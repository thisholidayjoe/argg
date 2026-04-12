import * as Google from "expo-auth-session/providers/google";
import * as AuthSession from "expo-auth-session";
import { useCallback } from "react";
import { Platform } from "react-native";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";
// Must be non-empty strings to avoid a render-time throw in Google.useAuthRequest.
// Replace with real iOS / Android OAuth client IDs before App Store submission.
const IOS_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ||
  WEB_CLIENT_ID ||
  "not-configured";
const ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
  WEB_CLIENT_ID ||
  "not-configured";
const REDIRECT_PATH = "auth-callback";

export type SSOResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean };

// ── PKCE helpers ─────────────────────────────────────────────────────────────

async function generatePKCE(): Promise<{ verifier: string; challenge: string }> {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  const verifier = btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
  return { verifier, challenge };
}

// ── Exported so auth-callback.tsx can reuse it ────────────────────────────────
export async function fetchUserInfo(accessToken: string): Promise<SSOResult> {
  try {
    const res = await fetch("https://www.googleapis.com/userinfo/v2/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const info = await res.json();
    if (!info.email) return { success: false, error: "Could not retrieve email from Google." };
    return { success: true, email: info.email as string, name: (info.name as string) ?? null };
  } catch {
    return { success: false, error: "Could not fetch profile from Google." };
  }
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useGoogleAuth(): () => Promise<SSOResult> {
  const redirectUri = AuthSession.makeRedirectUri({ path: REDIRECT_PATH });

  // Called unconditionally (Rules of Hooks) — all three IDs must be defined.
  const [request, _response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    iosClientId: IOS_CLIENT_ID,
    androidClientId: ANDROID_CLIENT_ID,
    redirectUri,
  });

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return { success: false, error: "Google Sign-In is not configured yet." };
    }

    // ── Web: manual popup + localStorage polling ──────────────────────────────
    // The popup loads Google auth, Google redirects to /auth-callback which does
    // the PKCE exchange and writes the result to localStorage. We poll here.
    if (Platform.OS === "web") {
      const { verifier, challenge } = await generatePKCE();

      // Encode the verifier + redirectUri inside the state so auth-callback
      // can recover them from the URL itself — no localStorage dependency.
      const statePayload = btoa(JSON.stringify({ v: verifier, r: redirectUri }))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");

      // Also stash in localStorage as fallback (works when storage is shared)
      localStorage.setItem("google_pkce_verifier", verifier);
      localStorage.setItem("google_pkce_redirect_uri", redirectUri);
      localStorage.setItem("google_auth_mode", "popup");
      localStorage.removeItem("google_auth_result");

      const params = new URLSearchParams({
        client_id: WEB_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state: statePayload,
        code_challenge: challenge,
        code_challenge_method: "S256",
        access_type: "online",
      });

      const popup = window.open(
        `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
        "google_oauth_popup",
        "width=520,height=640,top=100,left=200,scrollbars=yes,resizable=yes"
      );

      return new Promise<SSOResult>((resolve) => {
        const startTs = Date.now();
        let popupClosed = false;
        let closedAt = 0;

        const timer = setInterval(() => {
          // Check for result written by auth-callback.tsx
          const raw = localStorage.getItem("google_auth_result");
          if (raw) {
            clearInterval(timer);
            localStorage.removeItem("google_auth_result");
            localStorage.removeItem("google_auth_mode");
            try {
              resolve(JSON.parse(raw) as SSOResult);
            } catch {
              resolve({ success: false, error: "Invalid auth response." });
            }
            return;
          }

          // Detect popup close
          try {
            if (popup && popup.closed && !popupClosed) {
              popupClosed = true;
              closedAt = Date.now();
            }
          } catch { /* cross-origin check can throw */ }

          // Give 2 s after popup closes for any late localStorage writes
          if (popupClosed && Date.now() - closedAt > 2000) {
            clearInterval(timer);
            localStorage.removeItem("google_auth_mode");
            resolve({ success: false, error: "Cancelled", cancelled: true });
            return;
          }

          // Overall timeout: 3 minutes
          if (Date.now() - startTs > 180_000) {
            clearInterval(timer);
            popup?.close();
            localStorage.removeItem("google_auth_mode");
            resolve({ success: false, error: "Sign-in timed out." });
          }
        }, 300);
      });
    }

    // ── Native: expo-auth-session (ASWebAuthSession / Chrome Custom Tab) ──────
    const nativeId = Platform.OS === "ios" ? IOS_CLIENT_ID : ANDROID_CLIENT_ID;
    if (nativeId === "not-configured") {
      return {
        success: false,
        error: "Google Sign-In requires a native build with a platform-specific OAuth client ID. Use email/password sign-in in Expo Go.",
      };
    }

    const result = await promptAsync();

    if (result.type === "success" && result.authentication?.accessToken) {
      return fetchUserInfo(result.authentication.accessToken);
    }

    if (result.type === "success" && result.url) {
      try {
        const url = new URL(result.url);
        const code = url.searchParams.get("code");
        const codeVerifier = request?.codeVerifier;
        if (code && codeVerifier) {
          const tokenResponse = await AuthSession.exchangeCodeAsync(
            {
              code,
              redirectUri,
              clientId: WEB_CLIENT_ID,
              extraParams: { code_verifier: codeVerifier },
            },
            { tokenEndpoint: "https://oauth2.googleapis.com/token" }
          );
          if (tokenResponse.accessToken) {
            return fetchUserInfo(tokenResponse.accessToken);
          }
        }
      } catch { /* fall through */ }
    }

    if (result.type === "cancel" || result.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    return { success: false, error: "Sign-in failed. Please try again." };
  }, [request, promptAsync, redirectUri]);
}
