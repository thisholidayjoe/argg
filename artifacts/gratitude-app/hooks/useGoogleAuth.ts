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

export function useGoogleAuth(): () => Promise<SSOResult> {
  // Always point the redirect at our custom /auth-callback route.
  // That page uses '*' as postMessage target, bypassing the Replit iframe
  // sandbox restriction that silently drops same-origin postMessages.
  const redirectUri = AuthSession.makeRedirectUri({ path: REDIRECT_PATH });

  const [request, _response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    redirectUri,
  });

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return { success: false, error: "Google Sign-In is not configured yet." };
    }

    // --- Set up fallback listeners BEFORE opening the popup ---
    // If window.opener.postMessage works, promptAsync() resolves with 'success'.
    // If it doesn't (Replit sandbox), auth-callback.tsx fires BroadcastChannel
    // or writes to localStorage, and we pick that up here to complete the flow.
    let fallbackResolve: ((url: string | null) => void) | null = null;
    let bcChannel: BroadcastChannel | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const fallbackUrlPromise = new Promise<string | null>((resolve) => {
      if (Platform.OS !== "web") { resolve(null); return; }

      fallbackResolve = resolve;
      const startTs = Date.now();

      // BroadcastChannel listener (fires while popup is still open)
      try {
        bcChannel = new BroadcastChannel("expo_auth_session_bc");
        bcChannel.onmessage = (event) => {
          if (event.data?.url) {
            bcChannel?.close();
            bcChannel = null;
            if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
            resolve(event.data.url as string);
          }
        };
      } catch { /* BroadcastChannel not supported */ }

      // localStorage polling (last resort, fires after popup closes)
      pollTimer = setInterval(() => {
        try {
          const raw = localStorage.getItem("expo_auth_callback");
          if (raw) {
            const { url, ts } = JSON.parse(raw) as { url: string; ts: number };
            if (ts > startTs) {
              clearInterval(pollTimer!);
              pollTimer = null;
              bcChannel?.close();
              bcChannel = null;
              localStorage.removeItem("expo_auth_callback");
              resolve(url);
            }
          }
        } catch { /* ignore */ }
        if (Date.now() - startTs > 120_000) {
          clearInterval(pollTimer!);
          pollTimer = null;
          resolve(null);
        }
      }, 500);
    });

    // --- Open Google OAuth popup ---
    const result = await promptAsync();

    // Clean up listeners if promptAsync resolved normally
    bcChannel?.close();
    if (pollTimer) clearInterval(pollTimer);
    fallbackResolve?.(null); // release the fallback promise

    // --- Happy path: opener.postMessage worked, expo-auth-session did PKCE exchange ---
    if (result.type === "success" && result.authentication?.accessToken) {
      return fetchUserInfo(result.authentication.accessToken);
    }

    // --- Fallback path: popup used BroadcastChannel or localStorage ---
    // promptAsync resolves with 'dismiss' after the popup closes.
    // fallbackUrlPromise may already be resolved with the auth URL.
    const fallbackUrl = await fallbackUrlPromise;
    if (fallbackUrl) {
      try {
        const url = new URL(fallbackUrl);
        const code = url.searchParams.get("code");
        const codeVerifier = request?.codeVerifier;
        if (!code) return { success: false, error: "No authorization code in callback." };
        if (!codeVerifier) return { success: false, error: "PKCE verifier missing." };

        const tokenResponse = await AuthSession.exchangeCodeAsync(
          {
            code,
            redirectUri,
            clientId: WEB_CLIENT_ID,
            extraParams: { code_verifier: codeVerifier },
          },
          { tokenEndpoint: "https://oauth2.googleapis.com/token" }
        );
        return fetchUserInfo(tokenResponse.accessToken ?? "");
      } catch (e) {
        return { success: false, error: "Token exchange failed. Please try again." };
      }
    }

    // --- User cancelled or something else went wrong ---
    if (result.type === "cancel" || result.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    return { success: false, error: "Sign-in failed. Please try again." };
  }, [request, promptAsync, redirectUri]);
}
