import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ScrollView,
  Alert,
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

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, loginWithSSO } = useAuth();
  const { skin } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "apple" | null>(null);
  const [ssoProvider, setSsoProvider] = useState<"google" | "apple" | null>(null);
  const [ssoEmail, setSsoEmail] = useState("");
  const [ssoError, setSsoError] = useState("");
  const ssoInputRef = useRef<TextInput>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Missing fields", "Please enter your email and password.");
      return;
    }
    setLoading(true);
    const result = await login(email.trim(), password);
    setLoading(false);
    if (!result.success) {
      Alert.alert("Login failed", result.error || "Something went wrong.");
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleSSO = (provider: "google" | "apple") => {
    setSsoEmail("");
    setSsoError("");
    setSsoProvider(provider);
  };

  const confirmSSO = async () => {
    if (!ssoProvider) return;
    const trimmed = ssoEmail.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setSsoError("Please enter a valid email address.");
      return;
    }
    setSsoProvider(null);
    setSsoLoading(ssoProvider);
    const result = await loginWithSSO(ssoProvider, trimmed);
    setSsoLoading(null);
    if (!result.success) {
      Alert.alert("Sign-in failed", result.error || "Something went wrong.");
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
              placeholder="Email address"
              placeholderTextColor="rgba(255,255,255,0.35)"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          <View style={styles.inputWrapper}>
            <Feather name="lock" size={18} color="rgba(255,255,255,0.55)" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Password"
              placeholderTextColor="rgba(255,255,255,0.35)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoComplete="password"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
              <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="rgba(255,255,255,0.55)" />
            </TouchableOpacity>
          </View>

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
            onPress={() => handleSSO("google")}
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
            onPress={() => handleSSO("apple")}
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

      <Modal
        transparent
        visible={ssoProvider !== null}
        animationType="fade"
        onRequestClose={() => setSsoProvider(null)}
      >
        <KeyboardAvoidingView
          style={styles.ssoModalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.ssoModalCard}>
            <View style={styles.ssoModalHeader}>
              {ssoProvider === "google" ? (
                <MaterialCommunityIcons name="google" size={28} color="#DB4437" />
              ) : (
                <MaterialCommunityIcons name="apple" size={28} color="#111" />
              )}
              <Text style={styles.ssoModalTitle}>
                Sign in with {ssoProvider === "google" ? "Google" : "Apple"}
              </Text>
            </View>
            <Text style={styles.ssoModalSubtitle}>
              Enter the email address associated with your{" "}
              {ssoProvider === "google" ? "Google" : "Apple"} account.
            </Text>
            <TextInput
              ref={ssoInputRef}
              style={[styles.ssoModalInput, ssoError ? styles.ssoModalInputError : null]}
              placeholder="Email address"
              placeholderTextColor="#aaa"
              value={ssoEmail}
              onChangeText={(t) => { setSsoEmail(t); setSsoError(""); }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              returnKeyType="go"
              onSubmitEditing={confirmSSO}
            />
            {ssoError ? (
              <Text style={styles.ssoModalError}>{ssoError}</Text>
            ) : null}
            <View style={styles.ssoModalActions}>
              <TouchableOpacity
                style={styles.ssoModalCancel}
                onPress={() => setSsoProvider(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.ssoModalCancelText} numberOfLines={1}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.ssoModalConfirm,
                  ssoProvider === "google" ? styles.ssoModalConfirmGoogle : styles.ssoModalConfirmApple,
                ]}
                onPress={confirmSSO}
                activeOpacity={0.8}
              >
                <Text style={styles.ssoModalConfirmText} numberOfLines={1}>Continue</Text>
              </TouchableOpacity>
            </View>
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
  ssoModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  ssoModalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 360,
    gap: 16,
  },
  ssoModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  ssoModalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#1a1a1a",
  },
  ssoModalSubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#555",
    lineHeight: 20,
  },
  ssoModalInput: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#111",
    backgroundColor: "#f9f9f9",
  },
  ssoModalInputError: {
    borderColor: "#e53e3e",
  },
  ssoModalError: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#e53e3e",
    marginTop: -8,
  },
  ssoModalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  ssoModalCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#ddd",
    alignItems: "center",
  },
  ssoModalCancelText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#555",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  ssoModalConfirm: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  ssoModalConfirmGoogle: {
    backgroundColor: "#DB4437",
  },
  ssoModalConfirmApple: {
    backgroundColor: "#111111",
  },
  ssoModalConfirmText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
});
