import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import { useAppleAuth } from "@/hooks/useAppleAuth";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  ActivityIndicator,
  Image,
  ImageBackground,
  Modal,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const GLASS_BG = "rgba(0,0,0,0.48)";
const GLASS_BORDER = "rgba(255,255,255,0.18)";
const INPUT_BG = "rgba(255,255,255,0.10)";
const INPUT_BORDER = "rgba(255,255,255,0.18)";
const MODAL_BG = "rgba(20,22,22,0.97)";

type ForgotStep = "email" | "password";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, loginWithSSO, resetPassword } = useAuth();
  const { skin } = useTheme();
  const signInWithGoogle = useGoogleAuth();
  const signInWithApple = useAppleAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "apple" | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Forgot password modal state
  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotStep, setForgotStep] = useState<ForgotStep>("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [forgotDone, setForgotDone] = useState(false);

  const openForgot = () => {
    setForgotStep("email");
    setForgotEmail("");
    setForgotError(null);
    setNewPassword("");
    setConfirmPassword("");
    setForgotDone(false);
    setForgotVisible(true);
  };

  const closeForgot = () => setForgotVisible(false);

  const handleForgotEmailNext = async () => {
    const trimmed = forgotEmail.trim();
    if (!trimmed) {
      setForgotError("Please enter your email address.");
      return;
    }
    setForgotLoading(true);
    setForgotError(null);
    // Small delay to give a sense of verification
    await new Promise((r) => setTimeout(r, 400));
    setForgotLoading(false);
    setForgotStep("password");
  };

  const handleForgotReset = async () => {
    if (!newPassword) {
      setForgotError("Please enter a new password.");
      return;
    }
    if (newPassword.length < 6) {
      setForgotError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setForgotError("Passwords do not match.");
      return;
    }
    setForgotLoading(true);
    setForgotError(null);
    const result = await resetPassword(forgotEmail.trim(), newPassword);
    setForgotLoading(false);
    if (!result.success) {
      setForgotError(result.error ?? "Something went wrong.");
    } else {
      setForgotDone(true);
    }
  };

  const handleLogin = async () => {
    setLoginError(null);
    if (!email.trim() || !password.trim()) {
      setLoginError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);
    if (!result.success) {
      if (result.pendingVerification && result.unverifiedEmail) {
        router.push({
          pathname: "/verify-email-pending",
          params: { userId: result.unverifiedUserId, email: result.unverifiedEmail },
        });
      } else {
        setLoginError(result.error || "Invalid email or password.");
      }
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleGoogleSSO = async () => {
    setSsoLoading("google");
    const ssoResult = await signInWithGoogle();
    if (!ssoResult.success) {
      setSsoLoading(null);
      return;
    }
    const result = await loginWithSSO("google", ssoResult.email, ssoResult.name ?? undefined);
    setSsoLoading(null);
    if (!result.success) {
      setLoginError(result.error || "Something went wrong.");
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleAppleSSO = async () => {
    setSsoLoading("apple");
    const appleResult = await signInWithApple();
    if (!appleResult.success) {
      setSsoLoading(null);
      if (!appleResult.cancelled) {
        setLoginError(appleResult.error);
      }
      return;
    }
    const result = await loginWithSSO("apple", appleResult.email, appleResult.name ?? undefined);
    setSsoLoading(null);
    if (!result.success) {
      setLoginError(result.error || "Something went wrong.");
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  return (
    <ImageBackground
      source={require("@/assets/images/daily_bg_1.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <GradientOverlay />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 48 : 28),
            paddingBottom: insets.bottom + 40,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <Image
            source={require("@/assets/images/argg-logo-white.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Log in to your gratitude practice</Text>

          <View style={styles.inputWrapper}>
            <Feather name="mail" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Email or username"
              placeholderTextColor="rgba(255,255,255,0.35)"
              value={email}
              onChangeText={(t) => { setEmail(t); setLoginError(null); }}
              autoCapitalize="none"
              keyboardType="default"
              autoComplete="username"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Feather name="lock" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Password"
              placeholderTextColor="rgba(255,255,255,0.35)"
              value={password}
              onChangeText={(t) => { setPassword(t); setLoginError(null); }}
              secureTextEntry={!showPassword}
              autoComplete="password"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="rgba(255,255,255,0.55)" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={openForgot} style={styles.forgotBtn} activeOpacity={0.7}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          {loginError ? (
            <View style={styles.errorBanner}>
              <Feather name="alert-circle" size={14} color="#ff6b6b" style={{ marginRight: 6 }} />
              <Text style={styles.errorBannerText}>{loginError}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: skin.btnBg }]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={skin.btnText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: skin.btnText }]} numberOfLines={1}>Log In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.ssoBtn}
            onPress={handleGoogleSSO}
            disabled={ssoLoading !== null}
            activeOpacity={0.8}
          >
            {ssoLoading === "google" ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <MaterialCommunityIcons name="google" size={20} color="#DB4437" />
                <Text style={styles.ssoBtnText} numberOfLines={1}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.ssoBtn}
            onPress={handleAppleSSO}
            disabled={ssoLoading !== null}
            activeOpacity={0.8}
          >
            {ssoLoading === "apple" ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <MaterialCommunityIcons name="apple" size={22} color="#ffffff" />
                <Text style={styles.ssoBtnText} numberOfLines={1}>Continue with Apple</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/(auth)/signup")}
            style={styles.switchBtn}
          >
            <Text style={styles.switchText}>
              Don't have an account?{" "}
              <Text style={styles.switchLink}>Sign up</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Forgot Password Modal ── */}
      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={closeForgot}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {forgotDone ? "Password reset" : forgotStep === "email" ? "Reset password" : "New password"}
              </Text>
              <TouchableOpacity onPress={closeForgot} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Feather name="x" size={20} color="rgba(255,255,255,0.6)" />
              </TouchableOpacity>
            </View>

            {forgotDone ? (
              /* Success state */
              <View style={styles.doneWrapper}>
                <View style={styles.doneIcon}>
                  <Feather name="check" size={28} color="#4ade80" />
                </View>
                <Text style={styles.doneTitle}>Password updated</Text>
                <Text style={styles.doneSubtitle}>
                  You can now log in with your new password.
                </Text>
                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: skin.btnBg }]}
                  onPress={closeForgot}
                  activeOpacity={0.85}
                >
                  <Text style={[styles.modalPrimaryBtnText, { color: skin.btnText }]}>Back to Login</Text>
                </TouchableOpacity>
              </View>
            ) : forgotStep === "email" ? (
              /* Step 1: email */
              <View style={styles.modalBody}>
                <Text style={styles.modalSubtitle}>
                  Enter the email address for your account.
                </Text>

                <View style={styles.inputWrapper}>
                  <Feather name="mail" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder="Email address"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    value={forgotEmail}
                    onChangeText={(t) => { setForgotEmail(t); setForgotError(null); }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                    autoFocus
                  />
                </View>

                {forgotError ? (
                  <View style={styles.errorBanner}>
                    <Feather name="alert-circle" size={14} color="#ff6b6b" style={{ marginRight: 6 }} />
                    <Text style={styles.errorBannerText}>{forgotError}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: skin.btnBg }]}
                  onPress={handleForgotEmailNext}
                  disabled={forgotLoading}
                  activeOpacity={0.85}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color={skin.btnText} />
                  ) : (
                    <Text style={[styles.modalPrimaryBtnText, { color: skin.btnText }]}>Continue</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              /* Step 2: new password */
              <View style={styles.modalBody}>
                <Text style={styles.modalSubtitle}>
                  Choose a new password for{"\n"}
                  <Text style={{ color: "#fff", fontFamily: "Inter_600SemiBold" }}>{forgotEmail}</Text>
                </Text>

                <View style={styles.inputWrapper}>
                  <Feather name="lock" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="New password"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    value={newPassword}
                    onChangeText={(t) => { setNewPassword(t); setForgotError(null); }}
                    secureTextEntry={!showNew}
                    autoFocus
                  />
                  <TouchableOpacity onPress={() => setShowNew(!showNew)} style={styles.eyeBtn}>
                    <Feather name={showNew ? "eye-off" : "eye"} size={18} color="rgba(255,255,255,0.55)" />
                  </TouchableOpacity>
                </View>

                <View style={styles.inputWrapper}>
                  <Feather name="lock" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Confirm new password"
                    placeholderTextColor="rgba(255,255,255,0.35)"
                    value={confirmPassword}
                    onChangeText={(t) => { setConfirmPassword(t); setForgotError(null); }}
                    secureTextEntry={!showConfirm}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeBtn}>
                    <Feather name={showConfirm ? "eye-off" : "eye"} size={18} color="rgba(255,255,255,0.55)" />
                  </TouchableOpacity>
                </View>

                {forgotError ? (
                  <View style={styles.errorBanner}>
                    <Feather name="alert-circle" size={14} color="#ff6b6b" style={{ marginRight: 6 }} />
                    <Text style={styles.errorBannerText}>{forgotError}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: skin.btnBg }]}
                  onPress={handleForgotReset}
                  disabled={forgotLoading}
                  activeOpacity={0.85}
                >
                  {forgotLoading ? (
                    <ActivityIndicator color={skin.btnText} />
                  ) : (
                    <Text style={[styles.modalPrimaryBtnText, { color: skin.btnText }]}>Reset Password</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => { setForgotStep("email"); setForgotError(null); }}
                  style={styles.backBtn}
                  activeOpacity={0.7}
                >
                  <Feather name="arrow-left" size={14} color="rgba(255,255,255,0.5)" style={{ marginRight: 4 }} />
                  <Text style={styles.backBtnText}>Change email</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    gap: 28,
  },
  logoContainer: {
    alignItems: "center",
    paddingTop: 16,
  },
  logo: {
    width: 240,
    height: 112,
  },
  card: {
    backgroundColor: GLASS_BG,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    padding: 24,
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.65)",
    marginBottom: 4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: INPUT_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    color: "#ffffff",
  },
  eyeBtn: {
    padding: 4,
  },
  forgotBtn: {
    alignSelf: "flex-end",
    marginTop: -4,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.55)",
    textDecorationLine: "underline",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,80,80,0.12)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,80,80,0.25)",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#ff6b6b",
  },
  primaryBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  dividerText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.45)",
  },
  ssoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: INPUT_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    height: 52,
    width: "100%",
  },
  ssoBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
  },
  switchBtn: {
    alignItems: "center",
    marginTop: 4,
  },
  switchText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.55)",
  },
  switchLink: {
    color: "#ffffff",
    fontFamily: "Inter_600SemiBold",
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: MODAL_BG,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GLASS_BORDER,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
  },
  modalBody: {
    padding: 24,
    gap: 14,
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.6)",
    lineHeight: 20,
    marginBottom: 4,
  },
  modalPrimaryBtn: {
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  modalPrimaryBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 4,
  },
  backBtnText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.5)",
  },
  doneWrapper: {
    padding: 24,
    alignItems: "center",
    gap: 14,
  },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(74,222,128,0.12)",
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.3)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  doneTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
  },
  doneSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    lineHeight: 20,
  },
});
