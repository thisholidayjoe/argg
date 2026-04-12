import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function VerifyEmailScreen() {
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { markEmailVerified } = useAuth();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  const [requiresLogin, setRequiresLogin] = useState(false);

  useEffect(() => {
    (async () => {
      if (!userId) {
        setStatus("error");
        setMessage("Invalid verification link.");
        return;
      }
      const result = await markEmailVerified(userId);
      if (result.success) {
        setStatus("success");
        if (result.requiresLogin) {
          setRequiresLogin(true);
          setMessage("Your email is confirmed. Please log in to start your gratitude practice.");
        } else {
          setMessage("Your email has been verified. Welcome to ARGG!");
        }
      } else {
        setStatus("error");
        setMessage(result.error || "Verification failed.");
      }
    })();
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40 }]}>
      <View style={styles.card}>
        {status === "loading" && (
          <>
            <ActivityIndicator size="large" color="#8B6914" />
            <Text style={styles.title}>Verifying your email...</Text>
          </>
        )}

        {status === "success" && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: "#f0fdf4", borderColor: "#86efac" }]}>
              <Feather name="check" size={32} color="#22c55e" />
            </View>
            <Text style={styles.title}>Email verified!</Text>
            <Text style={styles.message}>{message}</Text>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => requiresLogin ? router.replace("/(auth)/login") : router.replace("/(main)/(tabs)/home")}
            >
              <Text style={styles.btnText}>{requiresLogin ? "Log in" : "Start your practice"}</Text>
            </TouchableOpacity>
          </>
        )}

        {status === "error" && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: "#fff5f5", borderColor: "#fca5a5" }]}>
              <Feather name="x" size={32} color="#c0392b" />
            </View>
            <Text style={styles.title}>Something went wrong</Text>
            <Text style={styles.message}>{message}</Text>
            <TouchableOpacity
              style={styles.btn}
              onPress={() => router.replace("/(auth)/login")}
            >
              <Text style={styles.btnText}>Back to login</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf7f2",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 36,
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  message: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#3a2e1a",
    textAlign: "center",
    lineHeight: 22,
  },
  btn: {
    backgroundColor: "#8B6914",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 32,
    marginTop: 8,
  },
  btnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#faf7f2",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
});
