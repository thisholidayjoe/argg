import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export type SSOResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean };

export function useGoogleAuth(): () => Promise<SSOResult> {
  const [_request, _response, promptAsync] = Google.useAuthRequest({
    webClientId: WEB_CLIENT_ID,
  });

  return useCallback(async (): Promise<SSOResult> => {
    if (!WEB_CLIENT_ID) {
      return {
        success: false,
        error: "Google Sign-In is not configured yet. Please add your Google Client ID.",
      };
    }

    const result = await promptAsync();

    if (result.type === "cancel" || result.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    if (result.type !== "success" || !result.authentication?.accessToken) {
      return { success: false, error: "Sign-in failed. Please try again." };
    }

    try {
      const userInfoRes = await fetch(
        "https://www.googleapis.com/userinfo/v2/me",
        { headers: { Authorization: `Bearer ${result.authentication.accessToken}` } }
      );
      const userInfo = await userInfoRes.json();
      if (!userInfo.email) {
        return { success: false, error: "Could not retrieve email from Google." };
      }
      return {
        success: true,
        email: userInfo.email as string,
        name: (userInfo.name as string) ?? null,
      };
    } catch {
      return { success: false, error: "Could not fetch profile from Google." };
    }
  }, [promptAsync]);
}
