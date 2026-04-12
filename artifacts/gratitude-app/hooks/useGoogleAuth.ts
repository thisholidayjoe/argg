import * as Google from "expo-auth-session/providers/google";
import * as AuthSession from "expo-auth-session";
import { useCallback } from "react";
import { Platform } from "react-native";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const REDIRECT_PATH = "auth-callback";

export type SSOResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean };

// ── PKCE helpers (web only) ──────────────────────────────────────────────────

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

// ── Hook ────────────────────────────────────────────────────────────────────

export function useGoogleAuth(): () => Promise<SSOResult> {
  const redirectUri = AuthSession.makeRedirectUri({ path: REDIRECT_PATH });

  // Only used on native — harmless on web
  const [request, _response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    redirectUri,
  });

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return { success: false, error: "Google Sign-In is not configured yet." };
    }

    // ── Web: full-page redirect (no popup, no cross-window messaging) ─────────
    // Google redirects straight back to /auth-callback which handles the
    // PKCE exchange and logs the user in directly via AuthContext.
    if (Platform.OS === "web") {
      const { verifier, challenge } = await generatePKCE();
      const state =
        Math.random().toString(36).slice(2) +
        Math.random().toString(36).slice(2);

      localStorage.setItem("google_pkce_verifier", verifier);
      localStorage.setItem("google_pkce_state", state);
      localStorage.setItem("google_pkce_redirect_uri", redirectUri);

      const params = new URLSearchParams({
        client_id: WEB_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        access_type: "online",
      });

      window.location.href =
        `https://accounts.google.com/o/oauth2/v2/auth?${params}`;

      // Page navigates away — this promise never settles (that's fine).
      return new Promise<SSOResult>(() => {});
    }

    // ── Native: standard expo-auth-session popup/ASWebAuth flow ──────────────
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
