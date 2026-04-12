import { useAuth, SignupData } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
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
  Modal,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signup, loginWithSSO } = useAuth();
  const { skin } = useTheme();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [consentEmail, setConsentEmail] = useState(false);
  const [consentSms, setConsentSms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "apple" | null>(null);
  const [ssoProvider, setSsoProvider] = useState<"google" | "apple" | null>(null);
  const [ssoEmail, setSsoEmail] = useState("");
  const [ssoError, setSsoError] = useState("");
  const ssoInputRef = useRef<TextInput>(null);

  const handleSignup = async () => {
    if (!email.trim() || !phone.trim() || !username.trim() || !password.trim()) {
      Alert.alert("Missing fields", "Please fill in all required fields.");
      return;
    }
    if (!consentEmail && !consentSms) {
      Alert.alert(
        "Consent required",
        "Under GDPR and CCPA, you must consent to at least one communication method to create an account."
      );
      return;
    }
    if (password.length < 8) {
      Alert.alert("Weak password", "Password must be at least 8 characters.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    setLoading(true);
    const data: SignupData = { email: email.trim(), phone: phone.trim(), username: username.trim(), password, consentEmail, consentSms };
    const result = await signup(data);
    setLoading(false);
    if (!result.success) {
      Alert.alert("Signup failed", result.error || "Something went wrong.");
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

  const Checkbox = ({ value, onToggle, label }: { value: boolean; onToggle: () => void; label: string }) => (
    <TouchableOpacity onPress={onToggle} style={styles.checkRow} activeOpacity={0.7}>
      <View style={[styles.checkbox, { borderColor: skin.btnBg }, value && { backgroundColor: skin.btnBg }]}>
        {value && <Feather name="check" size={13} color={skin.btnText} />}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 20), paddingBottom: insets.bottom + 40 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Image source={require("@/assets/images/icon.png")} style={styles.logo} resizeMode="contain" />
        <Image source={require("@/assets/images/argg-logo-white.png")} style={styles.arggLogo} resizeMode="contain" />
        <Text style={styles.tagline}>A Reason to be Grateful, Going</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Begin your daily gratitude practice</Text>

        <View style={styles.inputWrapper}>
          <Feather name="mail" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={styles.input} placeholder="Email address *" placeholderTextColor="#b0a080" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="phone" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={styles.input} placeholder="Phone number *" placeholderTextColor="#b0a080" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="user" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={styles.input} placeholder="Username *" placeholderTextColor="#b0a080" value={username} onChangeText={setUsername} autoCapitalize="none" autoComplete="username" />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Password (min. 8 chars) *" placeholderTextColor="#b0a080" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="new-password" />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="#7a6a50" />
          </TouchableOpacity>
        </View>

        <View style={styles.consentBox}>
          <Text style={styles.consentTitle}>Communication Preferences</Text>
          <Text style={styles.consentDesc}>
            In accordance with GDPR and CCPA, please indicate how you'd like to receive updates from us. You may withdraw consent at any time in settings.
          </Text>
          <Checkbox
            value={consentEmail}
            onToggle={() => setConsentEmail(!consentEmail)}
            label="I consent to receiving emails from ARGG (updates, reminders, newsletters)"
          />
          <Checkbox
            value={consentSms}
            onToggle={() => setConsentSms(!consentSms)}
            label="I consent to receiving SMS text messages from ARGG (reminders and notifications)"
          />
          <Text style={styles.consentFooter}>
            Your personal data is processed in accordance with our Privacy Policy. You have the right to access, rectify, or delete your data at any time.
          </Text>
        </View>

        <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: skin.btnBg }]} onPress={handleSignup} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color={skin.btnText} /> : <Text style={[styles.primaryBtnText, { color: skin.btnText }]} numberOfLines={1}>Create Account</Text>}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or sign up with</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.ssoRow}>
          <TouchableOpacity style={styles.ssoBtn} onPress={() => handleSSO("google")} disabled={ssoLoading !== null} activeOpacity={0.8}>
            {ssoLoading === "google" ? <ActivityIndicator color="#8B6914" size="small" /> : <><Feather name="globe" size={20} color="#DB4437" /><Text style={styles.ssoBtnText} numberOfLines={1}>Google</Text></>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.ssoBtn} onPress={() => handleSSO("apple")} disabled={ssoLoading !== null} activeOpacity={0.8}>
            {ssoLoading === "apple" ? <ActivityIndicator color="#8B6914" size="small" /> : <><Feather name="smartphone" size={20} color="#1a1006" /><Text style={styles.ssoBtnText} numberOfLines={1}>Apple</Text></>}
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.back()} style={styles.switchBtn}>
          <Text style={styles.switchText}>Already have an account? <Text style={styles.switchLink}>Log in</Text></Text>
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
              <Feather name="globe" size={26} color="#DB4437" />
            ) : (
              <Feather name="smartphone" size={26} color="#111" />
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
          {ssoError ? <Text style={styles.ssoModalError}>{ssoError}</Text> : null}
          <View style={styles.ssoModalActions}>
            <TouchableOpacity style={styles.ssoModalCancel} onPress={() => setSsoProvider(null)} activeOpacity={0.8}>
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
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7f2" },
  content: { paddingHorizontal: 28 },
  header: { alignItems: "center", marginBottom: 28 },
  logo: { width: 64, height: 64, borderRadius: 18, marginBottom: 10 },
  arggLogo: { width: 140, height: 44, marginTop: 4 },
  tagline: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50", marginTop: 4, letterSpacing: 0.5 },
  form: { gap: 14 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#1a1006" },
  subtitle: { fontSize: 15, fontFamily: "Inter_400Regular", color: "#7a6a50", marginBottom: 4 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f4efe6",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16, fontFamily: "Inter_400Regular", color: "#1a1006" },
  eyeBtn: { padding: 4 },
  consentBox: {
    backgroundColor: "#f4efe6",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    padding: 16,
    gap: 10,
  },
  consentTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#1a1006" },
  consentDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 18 },
  consentFooter: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#b0a080", lineHeight: 17, marginTop: 4 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#8B6914",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxChecked: { backgroundColor: "#8B6914" },
  checkLabel: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#3a2e1a", lineHeight: 19 },
  primaryBtn: { backgroundColor: "#8B6914", borderRadius: 14, height: 52, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 1, textTransform: "uppercase", textAlign: "center" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#d4c8b0" },
  dividerText: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  ssoRow: { flexDirection: "row", gap: 12 },
  ssoBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: "#f4efe6", borderRadius: 14, borderWidth: 1, borderColor: "#d4c8b0", height: 52,
  },
  ssoBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#1a1006", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
  switchBtn: { alignItems: "center", marginTop: 8 },
  switchText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  switchLink: { color: "#8B6914", fontFamily: "Inter_600SemiBold" },
  ssoModalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center", justifyContent: "center", padding: 28,
  },
  ssoModalCard: {
    backgroundColor: "#ffffff", borderRadius: 20,
    padding: 24, width: "100%", maxWidth: 360, gap: 16,
  },
  ssoModalHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  ssoModalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#1a1a1a" },
  ssoModalSubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#555", lineHeight: 20 },
  ssoModalInput: {
    borderWidth: 1.5, borderColor: "#ddd", borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, fontFamily: "Inter_400Regular", color: "#111", backgroundColor: "#f9f9f9",
  },
  ssoModalInputError: { borderColor: "#e53e3e" },
  ssoModalError: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#e53e3e", marginTop: -8 },
  ssoModalActions: { flexDirection: "row", gap: 12, marginTop: 4 },
  ssoModalCancel: {
    flex: 1, paddingVertical: 13, borderRadius: 12,
    borderWidth: 1.5, borderColor: "#ddd", alignItems: "center",
  },
  ssoModalCancelText: {
    fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#555",
    textTransform: "uppercase", letterSpacing: 0.6,
  },
  ssoModalConfirm: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: "center" },
  ssoModalConfirmGoogle: { backgroundColor: "#DB4437" },
  ssoModalConfirmApple: { backgroundColor: "#111111" },
  ssoModalConfirmText: {
    fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#ffffff",
    textTransform: "uppercase", letterSpacing: 0.6,
  },
});
