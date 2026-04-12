import * as Google from "expo-auth-session/providers/google";
import * as AuthSession from "expo-auth-session";
import { useCallback, useEffect, useRef } from "react";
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
  const redirectUri = AuthSession.makeRedirectUri({ path: REDIRECT_PATH });

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
    redirectUri,
  });

  // Keep a stable ref to the latest request so the callback always sees
  // the current codeVerifier even if the request object identity changes.
  const requestRef = useRef(request);
  useEffect(() => { requestRef.current = request; }, [request]);

  // Keep a ref to the latest response so we can wait for the auto-exchange.
  const responseRef = useRef(response);
  useEffect(() => { responseRef.current = response; }, [response]);

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return { success: false, error: "Google Sign-In is not configured yet." };
    }

    // --- Fallback listeners for non-opener environments (Replit iframe) ---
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

    // --- Open the popup ---
    const result = await promptAsync();

    const cleanup = () => {
      bcChannel?.close(); bcChannel = null;
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    };

    // Helper: attempt PKCE code exchange given an auth code URL or code string
    const tryExchangeCode = async (authUrl: string): Promise<SSOResult | null> => {
      try {
        const url = new URL(authUrl);
        const code = url.searchParams.get("code");
        const codeVerifier = requestRef.current?.codeVerifier;
        if (!code || !codeVerifier) return null;

        const tokenResponse = await AuthSession.exchangeCodeAsync(
          {
            code,
            redirectUri,
            clientId: WEB_CLIENT_ID,
            extraParams: { code_verifier: codeVerifier },
          },
          { tokenEndpoint: "https://oauth2.googleapis.com/token" }
        );

        const accessToken = tokenResponse.accessToken;
        if (!accessToken) return { success: false, error: "No access token returned." };
        return fetchUserInfo(accessToken);
      } catch (e: unknown) {
        const err = e as { message?: string; error?: string };
        const msg = err?.message ?? err?.error ?? "Token exchange failed.";
        return { success: false, error: `Sign-in error: ${msg}` };
      }
    };

    // --- Path 1: auto-exchange already completed (access token ready) ---
    if (result.type === "success" && result.authentication?.accessToken) {
      cleanup();
      return fetchUserInfo(result.authentication.accessToken);
    }

    // --- Path 2: promptAsync gave us a success URL - extract and exchange code ---
    if (result.type === "success" && result.url) {
      cleanup();
      const exchangeResult = await tryExchangeCode(result.url);
      if (exchangeResult) return exchangeResult;
    }

    // --- Path 3: wait for BroadcastChannel / localStorage to deliver the URL ---
    // (happens when window.opener is blocked by Replit's iframe sandbox)
    const fallbackUrl = await Promise.race([
      fallbackUrlPromise,
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ]);
    cleanup();

    if (fallbackUrl) {
      const exchangeResult = await tryExchangeCode(fallbackUrl);
      if (exchangeResult) return exchangeResult;
    }

    // --- Cancelled or completely failed ---
    if (result.type === "cancel" || result.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    if (result.type === "error") {
      const errMsg = (result as any).error?.message ?? "Authorization failed.";
      return { success: false, error: errMsg };
    }

    return { success: false, error: "Sign-in failed. Please try again." };
  }, [promptAsync, redirectUri]);
}
