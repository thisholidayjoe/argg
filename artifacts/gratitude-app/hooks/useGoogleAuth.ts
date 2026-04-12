import * as Google from "expo-auth-session/providers/google";
import * as AuthSession from "expo-auth-session";
import { useCallback } from "react";
import { Platform } from "react-native";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const REDIRECT_PATH = "auth-callback";

export type SSOResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean };

async function fetchUserInfo(accessToken: string): Promise<SSOResult> {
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

async function exchangeCode(
  code: string,
  codeVerifier: string,
  redirectUri: string
): Promise<string | null> {
  try {
    const tokenResponse = await AuthSession.exchangeCodeAsync(
      {
        code,
        redirectUri,
        clientId: WEB_CLIENT_ID,
        extraParams: { code_verifier: codeVerifier },
      },
      { tokenEndpoint: "https://oauth2.googleapis.com/token" }
    );
    return tokenResponse.accessToken ?? null;
  } catch {
    return null;
  }
}

export function useGoogleAuth(): () => Promise<SSOResult> {
  const redirectUri = AuthSession.makeRedirectUri({ path: REDIRECT_PATH });

  const [request, _response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    redirectUri,
  });

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return { success: false, error: "Google Sign-In is not configured yet." };
    }

    // --- Fallback listeners (BroadcastChannel + localStorage) ---
    // These fire when auth-callback.tsx falls back to non-opener methods.
    // Set up BEFORE opening the popup so no messages are missed.
    let bcChannel: BroadcastChannel | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const fallbackUrlPromise = new Promise<string | null>((resolve) => {
      if (Platform.OS !== "web") { resolve(null); return; }

      const startTs = Date.now();

      try {
        bcChannel = new BroadcastChannel("expo_auth_session_bc");
        bcChannel.onmessage = (event) => {
          if (event.data?.url) {
            bcChannel?.close(); bcChannel = null;
            if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
            resolve(event.data.url as string);
          }
        };
      } catch { /* BroadcastChannel not supported */ }

      pollTimer = setInterval(() => {
        try {
          const raw = localStorage.getItem("expo_auth_callback");
          if (raw) {
            const { url, ts } = JSON.parse(raw) as { url: string; ts: number };
            if (ts > startTs) {
              clearInterval(pollTimer!); pollTimer = null;
              bcChannel?.close(); bcChannel = null;
              localStorage.removeItem("expo_auth_callback");
              resolve(url);
            }
          }
        } catch { /* ignore */ }
        if (Date.now() - startTs > 120_000) {
          clearInterval(pollTimer!); pollTimer = null;
          resolve(null);
        }
      }, 500);
    });

    // --- Open the Google popup ---
    const result = await promptAsync();

    // --- Path 1: auto-exchange already completed ---
    if (result.type === "success" && result.authentication?.accessToken) {
      bcChannel?.close();
      if (pollTimer) clearInterval(pollTimer);
      return fetchUserInfo(result.authentication.accessToken);
    }

    // --- Path 2: we got the code but exchange hasn't run yet ---
    // promptAsync() resolves with the raw redirect params before
    // the internal PKCE exchange finishes — do it ourselves.
    const params = result.type === "success" ? (result as any).params as Record<string, string> : null;
    const code = params?.code;
    const codeVerifier = request?.codeVerifier;

    if (code && codeVerifier) {
      bcChannel?.close();
      if (pollTimer) clearInterval(pollTimer);
      const accessToken = await exchangeCode(code, codeVerifier, redirectUri);
      if (accessToken) return fetchUserInfo(accessToken);
    }

    // --- Path 3: BroadcastChannel / localStorage fallback ---
    // Wait up to 6 seconds for auth-callback.tsx to post the URL
    // (covers cases where opener.postMessage was blocked and the
    // popup used BroadcastChannel after loading auth-callback).
    const fallbackUrl = await Promise.race([
      fallbackUrlPromise,
      new Promise<null>((r) => setTimeout(() => r(null), 6000)),
    ]);

    bcChannel?.close();
    if (pollTimer) clearInterval(pollTimer);

    if (fallbackUrl) {
      try {
        const url = new URL(fallbackUrl);
        const fallbackCode = url.searchParams.get("code");
        if (fallbackCode && codeVerifier) {
          const accessToken = await exchangeCode(fallbackCode, codeVerifier, redirectUri);
          if (accessToken) return fetchUserInfo(accessToken);
        }
      } catch { /* ignore */ }
    }

    // --- Cancelled or unknown failure ---
    if (result.type === "cancel" || result.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    return { success: false, error: "Sign-in failed. Please try again." };
  }, [request, promptAsync, redirectUri]);
}
