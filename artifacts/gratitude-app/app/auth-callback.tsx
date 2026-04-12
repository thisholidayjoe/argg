import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";

/**
 * OAuth redirect landing page.
 *
 * When Google finishes authenticating it redirects to this route with
 * `?code=...&state=...` in the URL.  We need to hand those params back to
 * the window that opened us (the main app) so that expo-auth-session can
 * complete the PKCE code exchange.
 *
 * expo-web-browser's built-in maybeCompleteAuthSession() does the same
 * thing but uses window.location.origin as the postMessage target, which
 * fails silently inside a Replit iframe (opaque origin).  Using '*' here
 * bypasses that restriction.
 */
export default function AuthCallback() {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");

  useEffect(() => {
    if (typeof window === "undefined") return;

    const href = window.location.href;

    // 1. Try posting to the opener with '*' target (works in sandboxed iframes)
    if (window.opener) {
      try {
        window.opener.postMessage({ url: href }, "*");
        setStatus("done");
        // Give the parent a moment to process before closing
        setTimeout(() => window.close(), 300);
        return;
      } catch {
        // opener exists but postMessage threw — fall through
      }
    }

    // 2. Fallback: BroadcastChannel (same-origin, works when opener is null)
    try {
      const bc = new BroadcastChannel("expo_auth_session_bc");
      bc.postMessage({ url: href });
      bc.close();
      setStatus("done");
      setTimeout(() => window.close(), 300);
      return;
    } catch {
      // BroadcastChannel not supported — fall through
    }

    // 3. Last resort: localStorage polling
    try {
      localStorage.setItem(
        "expo_auth_callback",
        JSON.stringify({ url: href, ts: Date.now() })
      );
      setStatus("done");
      setTimeout(() => window.close(), 300);
    } catch {
      setStatus("error");
    }
  }, []);

  return (
    <View style={styles.container}>
      {status === "working" || status === "done" ? (
        <>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={styles.text}>Completing sign in...</Text>
        </>
      ) : (
        <Text style={styles.text}>
          Something went wrong. Please close this tab and try again.
        </Text>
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
  },
  text: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 16,
    fontFamily: "System",
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
