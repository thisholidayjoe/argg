import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";
import { useCallback } from "react";

export type AppleAuthResult =
  | { success: true; email: string; name: string | null }
  | { success: false; error: string; cancelled?: boolean; unavailable?: boolean };

export function useAppleAuth(): () => Promise<AppleAuthResult> {
  return useCallback(async (): Promise<AppleAuthResult> => {
    // Apple Authentication is not available on web or Android
    if (Platform.OS === "web") {
      return {
        success: false,
        error: "Apple Sign-In is only available on native iOS builds.",
        unavailable: true,
      };
    }

    let available = false;
    try {
      available = await AppleAuthentication.isAvailableAsync();
    } catch {
      available = false;
    }

    if (!available) {
      return {
        success: false,
        error: "Apple Sign-In is not available on this device. Please use iOS 13 or later.",
        unavailable: true,
      };
    }

    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      // Apple only provides email and full name on the VERY FIRST sign-in.
      // For returning users, fall back to a deterministic email derived from
      // the stable opaque user ID Apple provides on every sign-in.
      const email =
        credential.email ??
        `apple_${credential.user.replace(/[^a-zA-Z0-9]/g, "")}@privaterelay.appleid.com`;

      const name =
        [credential.fullName?.givenName, credential.fullName?.familyName]
          .filter(Boolean)
          .join(" ")
          .trim() || null;

      return { success: true, email, name };
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (err?.code === "ERR_REQUEST_CANCELED") {
        return { success: false, error: "Cancelled", cancelled: true };
      }
      return {
        success: false,
        error: err?.message ?? "Apple Sign-In failed. Please try again.",
      };
    }
  }, []);
}
