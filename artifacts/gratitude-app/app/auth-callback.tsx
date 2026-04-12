import { useAuth } from "@/context/AuthContext";
import { fetchUserInfo } from "@/hooks/useGoogleAuth";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";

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

      // ── Google denied / user cancelled ──
      if (errorParam) {
        router.replace("/(auth)/login");
        return;
      }

      // ── Not a Google OAuth redirect — this was the old popup path ──
      // (BroadcastChannel / localStorage fallback, kept for native compatibility)
      if (!code) {
        router.replace("/(auth)/login");
        return;
      }

      // ── Full-page redirect path: complete the PKCE exchange here ──
      const storedState = localStorage.getItem("google_pkce_state");
      const codeVerifier = localStorage.getItem("google_pkce_verifier");
      const redirectUri = localStorage.getItem("google_pkce_redirect_uri");

      // CSRF check
      if (state !== storedState) {
        setErrorMsg("Security check failed (state mismatch). Please try signing in again.");
        setStatus("error");
        return;
      }

      if (!codeVerifier || !redirectUri) {
        setErrorMsg("Sign-in session expired. Please go back and try again.");
        setStatus("error");
        return;
      }

      // Clean up localStorage
      localStorage.removeItem("google_pkce_verifier");
      localStorage.removeItem("google_pkce_state");
      localStorage.removeItem("google_pkce_redirect_uri");

      // Exchange auth code for access token
      try {
        const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: WEB_CLIENT_ID,
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
            code_verifier: codeVerifier,
          }).toString(),
        });

        const tokens = await tokenRes.json();

        if (!tokenRes.ok || !tokens.access_token) {
          const detail = tokens.error_description ?? tokens.error ?? "Token exchange failed.";
          setErrorMsg(`Google Sign-In error: ${detail}`);
          setStatus("error");
          return;
        }

        // Get user info
        const ssoResult = await fetchUserInfo(tokens.access_token);
        if (!ssoResult.success) {
          setErrorMsg(ssoResult.error);
          setStatus("error");
          return;
        }

        // Log in / create account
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
        const msg = e instanceof Error ? e.message : "Unexpected error during sign-in.";
        setErrorMsg(msg);
        setStatus("error");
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
