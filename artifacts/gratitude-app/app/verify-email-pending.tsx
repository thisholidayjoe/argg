import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function VerifyEmailPendingScreen() {
  const insets = useSafeAreaInsets();
  const { userId, email } = useLocalSearchParams<{ userId: string; email: string }>();
  const { sendVerificationEmail } = useAuth();
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<"idle" | "sent" | "error">("idle");
  const [resendError, setResendError] = useState("");

  const handleResend = async () => {
    if (!userId || !email) return;
    setResending(true);
    setResendStatus("idle");
    setResendError("");
    const result = await sendVerificationEmail(userId, email);
    setResending(false);
    if (result.success) {
      setResendStatus("sent");
    } else {
      setResendStatus("error");
      setResendError(result.error || "Something went wrong.");
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.card}>
        <Image
          source={require("@/assets/images/argg-logo-black.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <View style={styles.iconCircle}>
          <Feather name="mail" size={36} color="#8B6914" />
        </View>

        <Text style={styles.title}>Check your inbox</Text>

        <Text style={styles.body}>
          We sent a verification link to{"\n"}
          <Text style={styles.emailText}>{email}</Text>
        </Text>

        <Text style={styles.sub}>
          Tap the link in the email to activate your account. Once verified, you'll be logged in automatically.
        </Text>

        <View style={styles.divider} />

        <Text style={styles.resendLabel}>Didn't receive it?</Text>

        {resendStatus === "sent" ? (
          <View style={styles.sentBadge}>
            <Feather name="check-circle" size={16} color="#22c55e" />
            <Text style={styles.sentText}>Email resent — check your inbox.</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.resendBtn, resending && styles.resendBtnDisabled]}
            onPress={handleResend}
            disabled={resending}
          >
            {resending ? (
              <ActivityIndicator size="small" color="#8B6914" />
            ) : (
              <Text style={styles.resendBtnText}>Resend verification email</Text>
            )}
          </TouchableOpacity>
        )}

        {resendStatus === "error" && (
          <Text style={styles.errorText}>{resendError}</Text>
        )}

        <TouchableOpacity style={styles.backBtn} onPress={() => router.replace("/(auth)/login")}>
          <Feather name="arrow-left" size={15} color="#7a6a50" />
          <Text style={styles.backText}>Back to login</Text>
        </TouchableOpacity>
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
    borderRadius: 28,
    padding: 36,
    width: "100%",
    maxWidth: 400,
    alignItems: "center",
    gap: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    shadowColor: "#8B6914",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  logo: {
    width: 80,
    height: 28,
    marginBottom: 4,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#fdf8ef",
    borderWidth: 2,
    borderColor: "#e8d8b0",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#3a2e1a",
    textAlign: "center",
    lineHeight: 22,
  },
  emailText: {
    fontFamily: "Inter_600SemiBold",
    color: "#8B6914",
  },
  sub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
    textAlign: "center",
    lineHeight: 20,
  },
  divider: {
    width: "100%",
    height: 1,
    backgroundColor: "#e8e0d0",
    marginVertical: 4,
  },
  resendLabel: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
  },
  resendBtn: {
    borderWidth: 1.5,
    borderColor: "#8B6914",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: "center",
    minWidth: 200,
  },
  resendBtnDisabled: {
    opacity: 0.5,
  },
  resendBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#8B6914",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  sentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f0fdf4",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#86efac",
  },
  sentText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#166534",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#c0392b",
    textAlign: "center",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  backText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "#7a6a50",
  },
});
