import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";

const discovery = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

export type SSOResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean };

export function useGoogleAuth(): () => Promise<SSOResult> {
  const redirectUri = AuthSession.makeRedirectUri({ scheme: "gratitude-app" });

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      redirectUri,
      scopes: ["openid", "email", "profile"],
      responseType: AuthSession.ResponseType.Token,
    },
    discovery
  );

  return useCallback(async (): Promise<SSOResult> => {
    if (!GOOGLE_CLIENT_ID) {
      return {
        success: false,
        error:
          "Google Sign-In is not configured yet. Please add your Google Client ID.",
      };
    }

    const result = await promptAsync();

    if (result?.type === "cancel" || result?.type === "dismiss") {
      return { success: false, error: "Cancelled", cancelled: true };
    }

    if (result?.type !== "success" || !result.params?.access_token) {
      return { success: false, error: "Sign-in failed. Please try again." };
    }

    try {
      const userInfoRes = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        { headers: { Authorization: `Bearer ${result.params.access_token}` } }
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
