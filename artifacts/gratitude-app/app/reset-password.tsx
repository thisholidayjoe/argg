import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const { email } = useLocalSearchParams<{ email: string }>();
  const { resetPassword } = useAuth();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleReset = async () => {
    setError(null);
    if (!newPassword) {
      setError("Please enter a new password.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!email) {
      setError("Invalid reset link. Please request a new one.");
      return;
    }
    setLoading(true);
    const result = await resetPassword(email, newPassword);
    setLoading(false);
    if (!result.success) {
      setError(result.error || "Something went wrong.");
    } else {
      setDone(true);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {done ? (
            <>
              <View style={[styles.iconCircle, { backgroundColor: "#f0fdf4", borderColor: "#86efac" }]}>
                <Feather name="check" size={32} color="#22c55e" />
              </View>
              <Text style={styles.title}>Password updated</Text>
              <Text style={styles.subtitle}>
                Your password has been changed successfully. You can now log in with your new password.
              </Text>
              <TouchableOpacity
                style={styles.btn}
                onPress={() => router.replace("/(auth)/login")}
              >
                <Text style={styles.btnText}>Back to Login</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={[styles.iconCircle, { backgroundColor: "#fdf8ef", borderColor: "#e8d8b0" }]}>
                <Feather name="lock" size={32} color="#8B6914" />
              </View>
              <Text style={styles.title}>Choose a new password</Text>
              <Text style={styles.subtitle}>
                Set a new password for{"\n"}
                <Text style={styles.emailText}>{email}</Text>
              </Text>

              <View style={styles.inputWrapper}>
                <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="New password"
                  placeholderTextColor="#b0a080"
                  value={newPassword}
                  onChangeText={(t) => { setNewPassword(t); setError(null); }}
                  secureTextEntry={!showNew}
                  autoFocus
                />
                <TouchableOpacity onPress={() => setShowNew(!showNew)} style={styles.eyeBtn}>
                  <Feather name={showNew ? "eye-off" : "eye"} size={18} color="#7a6a50" />
                </TouchableOpacity>
              </View>

              <View style={styles.inputWrapper}>
                <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Confirm new password"
                  placeholderTextColor="#b0a080"
                  value={confirmPassword}
                  onChangeText={(t) => { setConfirmPassword(t); setError(null); }}
                  secureTextEntry={!showConfirm}
                />
                <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeBtn}>
                  <Feather name={showConfirm ? "eye-off" : "eye"} size={18} color="#7a6a50" />
                </TouchableOpacity>
              </View>

              {error ? (
                <View style={styles.errorBanner}>
                  <Feather name="alert-circle" size={14} color="#c0392b" style={{ marginRight: 6 }} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.btn, loading && styles.btnDisabled]}
                onPress={handleReset}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#faf7f2" />
                ) : (
                  <Text style={styles.btnText}>Set New Password</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity onPress={() => router.replace("/(auth)/login")}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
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
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
    textAlign: "center",
    lineHeight: 20,
  },
  emailText: {
    fontFamily: "Inter_600SemiBold",
    color: "#8B6914",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#faf7f2",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0d5c0",
    width: "100%",
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: "#1a1006",
  },
  eyeBtn: {
    padding: 4,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff5f5",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#fca5a5",
    width: "100%",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#c0392b",
    flex: 1,
  },
  btn: {
    backgroundColor: "#8B6914",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#faf7f2",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  cancelText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "#7a6a50",
    marginTop: 4,
  },
});
