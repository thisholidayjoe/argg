import { useAuth } from "@/context/AuthContext";
import { fetchUserInfo } from "@/hooks/useGoogleAuth";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
} from "react-native";

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export default function AuthCallback() {
  const { loginWithSSO } = useAuth();
  const [status, setStatus] = useState<"working" | "error">("working");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const run = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get("code");
      const state = urlParams.get("state");
      const errorParam = urlParams.get("error");

      // ── Not an OAuth redirect — go back to login ───────────────────────────
      if (!code && !errorParam) {
        if (window.opener) window.close();
        else router.replace("/(auth)/login");
        return;
      }

      // ── Google denied / user cancelled ────────────────────────────────────
      if (errorParam) {
        const result = { success: false, error: "Google sign-in was cancelled." };
        if (localStorage.getItem("google_auth_mode") === "popup") {
          localStorage.setItem("google_auth_result", JSON.stringify(result));
          window.close();
        } else {
          router.replace("/(auth)/login");
        }
        return;
      }

      // ── Read PKCE data ─────────────────────────────────────────────────────
      // Primary: decode verifier + redirectUri from the state param (URL-based,
      // works regardless of localStorage isolation across popup/iframe contexts).
      let codeVerifier: string | null = null;
      let redirectUri: string | null = null;

      if (state) {
        try {
          const padded = state.replace(/-/g, "+").replace(/_/g, "/");
          const padLen = padded.length % 4;
          const decoded = JSON.parse(atob(padded + (padLen ? "=".repeat(4 - padLen) : "")));
          codeVerifier = decoded.v ?? null;
          redirectUri = decoded.r ?? null;
        } catch { /* fall through to localStorage */ }
      }

      // Fallback: localStorage (works when storage is shared between popup and parent)
      if (!codeVerifier) codeVerifier = localStorage.getItem("google_pkce_verifier");
      if (!redirectUri) redirectUri = localStorage.getItem("google_pkce_redirect_uri");

      const isPopup =
        window.opener != null || localStorage.getItem("google_auth_mode") === "popup";

      const fail = (msg: string) => {
        const result = { success: false, error: msg };
        if (isPopup) {
          localStorage.setItem("google_auth_result", JSON.stringify(result));
          window.close();
        } else {
          setErrorMsg(msg);
          setStatus("error");
        }
      };

      if (!codeVerifier || !redirectUri) {
        fail("Sign-in session expired. Please try again.");
        return;
      }

      // Clean up PKCE keys (keep google_auth_mode until we write the result)
      localStorage.removeItem("google_pkce_verifier");
      localStorage.removeItem("google_pkce_state");
      localStorage.removeItem("google_pkce_redirect_uri");

      // ── Exchange auth code for access token ───────────────────────────────
      try {
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code: code!,
            client_id: WEB_CLIENT_ID,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
            code_verifier: codeVerifier,
          }).toString(),
        });

        const tokens = await tokenRes.json();

        if (!tokenRes.ok || !tokens.access_token) {
          const detail =
            tokens.error_description ?? tokens.error ?? "Token exchange failed.";
          fail(`Google sign-in error: ${detail}`);
          return;
        }

        // ── Get user info ──────────────────────────────────────────────────
        const ssoResult = await fetchUserInfo(tokens.access_token);

        if (!ssoResult.success) {
          fail(ssoResult.error);
          return;
        }

        // ── Popup mode: store result and close ─────────────────────────────
        if (isPopup) {
          localStorage.setItem("google_auth_result", JSON.stringify(ssoResult));
          localStorage.removeItem("google_auth_mode");
          window.close();
          return;
        }

        // ── Redirect mode: log in directly and navigate ────────────────────
        const loginResult = await loginWithSSO(
          "google",
          ssoResult.email,
          ssoResult.name ?? undefined
        );

        if (!loginResult.success) {
          setErrorMsg(loginResult.error ?? "Could not complete sign-in.");
          setStatus("error");
          return;
        }

        router.replace("/(main)/(tabs)/home");
      } catch (e: unknown) {
        const msg =
          e instanceof Error ? e.message : "Unexpected error during sign-in.";
        fail(msg);
      }
    };

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.container}>
      {status === "working" ? (
        <>
          <ActivityIndicator size="large" color="#c9a84c" />
          <Text style={styles.text}>Completing sign in...</Text>
        </>
      ) : (
        <>
          <View style={styles.errorIcon}>
            <Feather name="alert-circle" size={32} color="#ff6b6b" />
          </View>
          <Text style={styles.errorTitle}>Sign-in failed</Text>
          <Text style={styles.errorMsg}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/(auth)/login")}
            activeOpacity={0.8}
          >
            <Text style={styles.backBtnText}>Back to Login</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
  },
  text: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 16,
    fontFamily: "System",
    textAlign: "center",
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(255,80,80,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,80,80,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  errorTitle: {
    color: "#ffffff",
    fontSize: 20,
    fontFamily: "System",
    fontWeight: "700",
  },
  errorMsg: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 14,
    fontFamily: "System",
    textAlign: "center",
    lineHeight: 20,
  },
  backBtn: {
    marginTop: 8,
    backgroundColor: "#c9a84c",
    borderRadius: 14,
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  backBtnText: {
    color: "#1a1006",
    fontSize: 14,
    fontFamily: "System",
    fontWeight: "600",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
