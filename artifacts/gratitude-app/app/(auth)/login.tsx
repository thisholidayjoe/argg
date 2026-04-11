import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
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
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, loginWithSSO } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState<"google" | "apple" | null>(null);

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

  const handleSSO = async (provider: "google" | "apple") => {
    setSsoLoading(provider);
    const result = await loginWithSSO(provider);
    setSsoLoading(null);
    if (!result.success) {
      Alert.alert("SSO failed", result.error || "Something went wrong.");
    } else {
      router.replace("/(main)/(tabs)/home");
    }
  };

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
        <Image
          source={require("@/assets/images/icon.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.appName}>ARGG</Text>
        <Text style={styles.tagline}>A Reason to be Grateful, Going</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Log in to your gratitude practice</Text>

        <View style={styles.inputWrapper}>
          <Feather name="mail" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor="#b0a080"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
        </View>

        <View style={styles.inputWrapper}>
          <Feather name="lock" size={18} color="#7a6a50" style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Password"
            placeholderTextColor="#b0a080"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoComplete="password"
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Feather name={showPassword ? "eye-off" : "eye"} size={18} color="#7a6a50" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
          {loading ? (
            <ActivityIndicator color="#faf7f2" />
          ) : (
            <Text style={styles.primaryBtnText}>Log In</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or continue with</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.ssoRow}>
          <TouchableOpacity
            style={styles.ssoBtn}
            onPress={() => handleSSO("google")}
            disabled={ssoLoading !== null}
            activeOpacity={0.8}
          >
            {ssoLoading === "google" ? (
              <ActivityIndicator color="#8B6914" size="small" />
            ) : (
              <>
                <Feather name="globe" size={20} color="#DB4437" />
                <Text style={styles.ssoBtnText}>Google</Text>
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
              <ActivityIndicator color="#8B6914" size="small" />
            ) : (
              <>
                <Feather name="smartphone" size={20} color="#1a1006" />
                <Text style={styles.ssoBtnText}>Apple</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.push("/(auth)/signup")} style={styles.switchBtn}>
          <Text style={styles.switchText}>
            Don't have an account? <Text style={styles.switchLink}>Sign up</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7f2" },
  content: { paddingHorizontal: 28 },
  header: { alignItems: "center", marginBottom: 36 },
  logo: { width: 72, height: 72, borderRadius: 20, marginBottom: 12 },
  appName: { fontSize: 32, fontFamily: "Inter_700Bold", color: "#8B6914", letterSpacing: 4 },
  tagline: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50", marginTop: 4, letterSpacing: 0.5 },
  form: { gap: 14 },
  title: { fontSize: 26, fontFamily: "Inter_700Bold", color: "#1a1006" },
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
  primaryBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#faf7f2" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "#d4c8b0" },
  dividerText: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  ssoRow: { flexDirection: "row", gap: 12 },
  ssoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#f4efe6",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    height: 52,
  },
  ssoBtnText: { fontSize: 15, fontFamily: "Inter_500Medium", color: "#1a1006" },
  switchBtn: { alignItems: "center", marginTop: 8 },
  switchText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  switchLink: { color: "#8B6914", fontFamily: "Inter_600SemiBold" },
});
