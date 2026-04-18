import { useAuth, SignupData } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useGoogleAuth } from "@/hooks/useGoogleAuth";
import { useAppleAuth } from "@/hooks/useAppleAuth";
import { Feather, AntDesign, Ionicons } from "@expo/vector-icons";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function computeAge(year: string, month: string, day: string): number | null {
  const y = parseInt(year, 10);
  const m = parseInt(month, 10);
  const d = parseInt(day, 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  const today = new Date();
  let age = today.getFullYear() - y;
  const mDiff = today.getMonth() + 1 - m;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < d)) age--;
  return age;
}

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signup, loginWithSSO, sendVerificationEmail } = useAuth();
  const { skin } = useTheme();
  const signInWithGoogle = useGoogleAuth();
  const signInWithApple = useAppleAuth();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [consentEmail, setConsentEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "apple" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [dobMonth, setDobMonth] = useState("");
  const [dobDay, setDobDay] = useState("");
  const [dobYear, setDobYear] = useState("");

  const handleSignup = async () => {
    setFormError(null);
    if (!email.trim() || !username.trim() || !password.trim()) {
      setFormError("Please fill in all required fields.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setFormError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }
    if (!consentEmail) {
      setFormError("You must consent to email communications to create an account (GDPR / CCPA requirement).");
      return;
    }

    const m = parseInt(dobMonth, 10);
    const d = parseInt(dobDay, 10);
    const y = parseInt(dobYear, 10);
    if (!dobMonth || !dobDay || !dobYear || isNaN(m) || isNaN(d) || isNaN(y) || dobYear.length !== 4) {
      setFormError("Please enter a valid date of birth.");
      return;
    }
    const age = computeAge(dobYear, dobMonth, dobDay);
    if (age === null || age < 13) {
      setFormError("You must be at least 13 years old to create an account.");
      return;
    }

    const dateOfBirth = `${dobYear}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

    setLoading(true);
    const data: SignupData = { email: email.trim(), username: username.trim(), password, consentEmail, dateOfBirth };
    const result = await signup(data);
    if (!result.success) {
      setLoading(false);
      setFormError(result.error || "Something went wrong. Please try again.");
      return;
    }
    await sendVerificationEmail(result.userId!, email.trim());
    setLoading(false);
    router.replace({
      pathname: "/verify-email-pending",
      params: { userId: result.userId!, email: email.trim() },
    });
  };

  const handleGoogleSSO = async () => {
    setFormError(null);
    setSsoLoading("google");
    const ssoResult = await signInWithGoogle();
    if (!ssoResult.success) {
      setSsoLoading(null);
      if (!ssoResult.cancelled) {
        setFormError(ssoResult.error || "Google sign-in failed.");
      }
      return;
    }
    const result = await loginWithSSO("google", ssoResult.email, ssoResult.name ?? undefined);
    setSsoLoading(null);
    if (!result.success) {
      setFormError(result.error || "Something went wrong.");
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

  const handleAppleSSO = async () => {
    setFormError(null);
    setSsoLoading("apple");
    const appleResult = await signInWithApple();
    if (!appleResult.success) {
      setSsoLoading(null);
      if (!appleResult.cancelled) {
        setFormError(appleResult.error || "Apple sign-in failed.");
      }
      return;
    }
    const result = await loginWithSSO("apple", appleResult.email, appleResult.name ?? undefined);
    setSsoLoading(null);
    if (!result.success) {
      setFormError(result.error || "Something went wrong.");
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
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 20), paddingBottom: insets.bottom + 40 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Image source={require("@/assets/images/argg-logo-black.png")} style={styles.arggLogo} resizeMode="contain" />
      </View>

      <View style={styles.form}>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Begin your daily gratitude practice</Text>

        <View style={styles.inputWrapper}>
          <Feather name="mail" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={styles.input} placeholder="Email address *" placeholderTextColor="#b0a080" value={email} onChangeText={(t) => { setEmail(t); setFormError(null); }} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="user" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={styles.input} placeholder="Username *" placeholderTextColor="#b0a080" value={username} onChangeText={(t) => { setUsername(t); setFormError(null); }} autoCapitalize="none" autoComplete="username" />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Password (min. 8 chars) *" placeholderTextColor="#b0a080" value={password} onChangeText={(t) => { setPassword(t); setFormError(null); }} secureTextEntry={!showPassword} autoComplete="new-password" />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="#7a6a50" />
          </TouchableOpacity>
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput style={[styles.input, { flex: 1 }]} placeholder="Confirm password *" placeholderTextColor="#b0a080" value={confirmPassword} onChangeText={(t) => { setConfirmPassword(t); setFormError(null); }} secureTextEntry={!showConfirmPassword} autoComplete="new-password" />
          <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
            <Feather name={showConfirmPassword ? "eye-off" : "eye"} size={18} color="#7a6a50" />
          </TouchableOpacity>
        </View>

        <View style={styles.dobSection}>
          <Text style={styles.dobLabel}>Date of birth *</Text>
          <Text style={styles.dobHint}>You must be 13 or older to use ARGG.</Text>
          <View style={styles.dobRow}>
            <View style={[styles.inputWrapper, styles.dobMonthInput]}>
              <TextInput
                style={styles.input}
                placeholder="MM"
                placeholderTextColor="#b0a080"
                value={dobMonth}
                onChangeText={(t) => { setDobMonth(t.replace(/[^0-9]/g, "").slice(0, 2)); setFormError(null); }}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
            <View style={[styles.inputWrapper, styles.dobDayInput]}>
              <TextInput
                style={styles.input}
                placeholder="DD"
                placeholderTextColor="#b0a080"
                value={dobDay}
                onChangeText={(t) => { setDobDay(t.replace(/[^0-9]/g, "").slice(0, 2)); setFormError(null); }}
                keyboardType="number-pad"
                maxLength={2}
              />
            </View>
            <View style={[styles.inputWrapper, styles.dobYearInput]}>
              <TextInput
                style={styles.input}
                placeholder="YYYY"
                placeholderTextColor="#b0a080"
                value={dobYear}
                onChangeText={(t) => { setDobYear(t.replace(/[^0-9]/g, "").slice(0, 4)); setFormError(null); }}
                keyboardType="number-pad"
                maxLength={4}
              />
            </View>
          </View>
        </View>

        <View style={styles.consentBox}>
          <Text style={styles.consentTitle}>Communication Preferences</Text>
          <Checkbox
            value={consentEmail}
            onToggle={() => { setConsentEmail(!consentEmail); setFormError(null); }}
            label="I consent to receiving emails from ARGG (updates, reminders, newsletters)"
          />
          <Text style={styles.consentFooter}>
            Your personal data is processed in accordance with our Privacy Policy. You have the right to access, rectify, or delete your data at any time.
          </Text>
        </View>

        {formError ? (
          <View style={styles.errorBanner}>
            <Feather name="alert-circle" size={14} color="#c0392b" style={{ marginRight: 8 }} />
            <Text style={styles.errorText}>{formError}</Text>
          </View>
        ) : null}

        <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: skin.btnBg }]} onPress={handleSignup} disabled={loading || ssoLoading !== null} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color={skin.btnText} /> : <Text style={[styles.primaryBtnText, { color: skin.btnText }]}>Create Account</Text>}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or sign up with</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.ssoStack}>
          <TouchableOpacity style={styles.ssoBtn} onPress={handleGoogleSSO} disabled={loading || ssoLoading !== null} activeOpacity={0.8}>
            {ssoLoading === "google" ? (
              <ActivityIndicator color="#8B6914" size="small" />
            ) : (
              <>
                <AntDesign name="google" size={20} color="#DB4437" />
                <Text style={styles.ssoBtnText}>Continue with Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.ssoBtn} onPress={handleAppleSSO} disabled={loading || ssoLoading !== null} activeOpacity={0.8}>
            {ssoLoading === "apple" ? (
              <ActivityIndicator color="#8B6914" size="small" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={22} color="#1a1006" />
                <Text style={styles.ssoBtnText}>Continue with Apple</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.back()} style={styles.switchBtn}>
          <Text style={styles.switchText}>Already have an account? <Text style={styles.switchLink}>Log in</Text></Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7f2" },
  content: { paddingHorizontal: 28 },
  header: { alignItems: "center", marginBottom: 28 },
  arggLogo: { width: 220, height: 88, marginTop: 4 },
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
  dobSection: {
    gap: 6,
  },
  dobLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#3a2e1a",
  },
  dobHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
  },
  dobRow: {
    flexDirection: "row",
    gap: 10,
  },
  dobMonthInput: {
    flex: 1,
  },
  dobDayInput: {
    flex: 1,
  },
  dobYearInput: {
    flex: 1.5,
  },
  consentBox: {
    backgroundColor: "#f4efe6",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    padding: 16,
    gap: 10,
  },
  consentTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#1a1006" },
  consentFooter: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#b0a080", lineHeight: 17, marginTop: 4 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  checkLabel: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#3a2e1a", lineHeight: 19 },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#fff5f5",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#fca5a5",
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#c0392b", lineHeight: 18 },
  primaryBtn: { borderRadius: 14, height: 52, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", letterSpacing: 1, textTransform: "uppercase" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#d4c8b0" },
  dividerText: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  ssoStack: { gap: 12 },
  ssoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#f4efe6",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    height: 52,
  },
  ssoBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#1a1006", letterSpacing: 0.4 },
  switchBtn: { alignItems: "center", marginTop: 8 },
  switchText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  switchLink: { color: "#8B6914", fontFamily: "Inter_600SemiBold" },
});
