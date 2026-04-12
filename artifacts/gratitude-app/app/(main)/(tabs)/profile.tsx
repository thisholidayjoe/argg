import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Platform,
  Alert,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, updateUsername, updatePassword, requestEmailChange } = useAuth();
  const { skin } = useTheme();
  const [newUsername, setNewUsername] = useState(user?.username || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sendingEmailChange, setSendingEmailChange] = useState(false);
  const [emailChangeSent, setEmailChangeSent] = useState(false);

  const handleUpdateUsername = async () => {
    if (!newUsername.trim() || newUsername.trim() === user?.username) return;
    setSavingUsername(true);
    const result = await updateUsername(newUsername.trim());
    setSavingUsername(false);
    if (result.success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Updated", "Your username has been updated.");
    } else {
      Alert.alert("Error", result.error || "Failed to update username.");
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert("Missing fields", "Please enter both your current and new password.");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Weak password", "New password must be at least 8 characters.");
      return;
    }
    setSavingPassword(true);
    const result = await updatePassword(currentPassword, newPassword);
    setSavingPassword(false);
    if (result.success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCurrentPassword("");
      setNewPassword("");
      Alert.alert("Updated", "Your password has been updated.");
    } else {
      Alert.alert("Error", result.error || "Failed to update password.");
    }
  };

  const handleEmailChangeRequest = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!newEmail.trim() || !emailRegex.test(newEmail.trim())) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }
    if (newEmail.trim().toLowerCase() === user?.email.toLowerCase()) {
      Alert.alert("Same email", "The new email must be different from your current one.");
      return;
    }
    setSendingEmailChange(true);
    const result = await requestEmailChange(newEmail.trim());
    setSendingEmailChange(false);
    if (result.success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEmailChangeSent(true);
      setNewEmail("");
    } else {
      Alert.alert("Error", result.error || "Failed to send confirmation email.");
    }
  };

  const handleLogout = () => {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out", style: "destructive", onPress: async () => {
          await logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  if (!user) return null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Profile</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 24) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Feather name="user" size={32} color="#8B6914" />
          </View>
          <Text style={styles.displayName}>{user.username}</Text>
          <Text style={styles.emailText}>{user.email}</Text>
          {user.isAdmin && (
            <View style={styles.adminBadge}>
              <Feather name="shield" size={12} color="#8B6914" />
              <Text style={styles.adminBadgeText}>Admin</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Account</Text>
          <View style={styles.infoRow}>
            <Feather name="mail" size={16} color="#7a6a50" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user.email}</Text>
            </View>
          </View>
          <View style={styles.infoRow}>
            <Feather name="phone" size={16} color="#7a6a50" />
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Phone</Text>
              <Text style={styles.infoValue}>{user.phone || "Not set"}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Change Email</Text>
          {emailChangeSent ? (
            <View style={styles.successBanner}>
              <Feather name="mail" size={18} color="#22c55e" />
              <View style={{ flex: 1 }}>
                <Text style={styles.successBannerTitle}>Confirmation sent</Text>
                <Text style={styles.successBannerSub}>
                  Check your new inbox and click the link to complete the change. The link expires in 30 minutes.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setEmailChangeSent(false)}>
                <Feather name="x" size={16} color="#7a6a50" />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.cardNote}>
                Enter your new email below. We'll send a confirmation link to that address — the change only takes effect once you click it.
              </Text>
              <View style={styles.inputWrapper}>
                <Feather name="mail" size={16} color="#7a6a50" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={newEmail}
                  onChangeText={setNewEmail}
                  placeholder="New email address"
                  placeholderTextColor="#b0a080"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
              </View>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: skin.btnBg }, (sendingEmailChange || !newEmail.trim()) && styles.saveBtnDisabled]}
                onPress={handleEmailChangeRequest}
                disabled={sendingEmailChange || !newEmail.trim()}
                activeOpacity={0.85}
              >
                {sendingEmailChange ? (
                  <ActivityIndicator color={skin.btnText} size="small" />
                ) : (
                  <Text style={[styles.saveBtnText, { color: skin.btnText }]} numberOfLines={1}>Send Confirmation Link</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Change Username</Text>
          <View style={styles.inputWrapper}>
            <Feather name="user" size={16} color="#7a6a50" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              value={newUsername}
              onChangeText={setNewUsername}
              placeholder="New username"
              placeholderTextColor="#b0a080"
              autoCapitalize="none"
            />
          </View>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: skin.btnBg }, (savingUsername || newUsername.trim() === user.username) && styles.saveBtnDisabled]}
            onPress={handleUpdateUsername}
            disabled={savingUsername || newUsername.trim() === user.username}
            activeOpacity={0.85}
          >
            {savingUsername ? <ActivityIndicator color={skin.btnText} size="small" /> : <Text style={[styles.saveBtnText, { color: skin.btnText }]} numberOfLines={1}>Save Username</Text>}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Change Password</Text>
          <View style={styles.inputWrapper}>
            <Feather name="lock" size={16} color="#7a6a50" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Current password"
              placeholderTextColor="#b0a080"
              secureTextEntry={!showCurrentPw}
            />
            <TouchableOpacity onPress={() => setShowCurrentPw(!showCurrentPw)} style={styles.eyeBtn}>
              <Feather name={showCurrentPw ? "eye-off" : "eye"} size={16} color="#7a6a50" />
            </TouchableOpacity>
          </View>
          <View style={styles.inputWrapper}>
            <Feather name="lock" size={16} color="#7a6a50" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="New password (min. 8 chars)"
              placeholderTextColor="#b0a080"
              secureTextEntry={!showNewPw}
            />
            <TouchableOpacity onPress={() => setShowNewPw(!showNewPw)} style={styles.eyeBtn}>
              <Feather name={showNewPw ? "eye-off" : "eye"} size={16} color="#7a6a50" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: skin.btnBg }, savingPassword && styles.saveBtnDisabled]}
            onPress={handleUpdatePassword}
            disabled={savingPassword}
            activeOpacity={0.85}
          >
            {savingPassword ? <ActivityIndicator color={skin.btnText} size="small" /> : <Text style={[styles.saveBtnText, { color: skin.btnText }]} numberOfLines={1}>Update Password</Text>}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Privacy & Consent</Text>
          <View style={styles.consentRow}>
            <Feather name={user.consentEmail ? "check-circle" : "x-circle"} size={18} color={user.consentEmail ? "#22c55e" : "#d4c8b0"} />
            <Text style={styles.consentText}>Email communications</Text>
          </View>
          <View style={styles.consentRow}>
            <Feather name={user.consentSms ? "check-circle" : "x-circle"} size={18} color={user.consentSms ? "#22c55e" : "#d4c8b0"} />
            <Text style={styles.consentText}>SMS communications</Text>
          </View>
          <Text style={styles.consentNote}>
            Your data is processed per GDPR and CCPA. Contact us to exercise your rights.
          </Text>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Feather name="log-out" size={18} color="#c0392b" />
          <Text style={styles.logoutBtnText} numberOfLines={1}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7f2" },
  header: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e8e0d0",
  },
  screenTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#1a1006" },
  content: { padding: 20, gap: 16 },
  avatarSection: { alignItems: "center", gap: 8, paddingVertical: 12 },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#f4efe6",
    borderWidth: 2, borderColor: "#d4c8b0",
    alignItems: "center", justifyContent: "center",
  },
  displayName: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#1a1006" },
  emailText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  adminBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#f4efe6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#d4c8b0",
  },
  adminBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#8B6914" },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  cardTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#1a1006" },
  infoRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  infoContent: { flex: 1, gap: 2 },
  infoLabel: { fontSize: 12, fontFamily: "Inter_500Medium", color: "#7a6a50" },
  infoValue: { fontSize: 15, fontFamily: "Inter_400Regular", color: "#1a1006" },
  infoNote: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#b0a080", marginTop: 2 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#faf7f2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", color: "#1a1006" },
  eyeBtn: { padding: 4 },
  saveBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 12,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
  cardNote: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 19 },
  successBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#f0fdf4",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#86efac",
  },
  successBannerTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#15803d" },
  successBannerSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#166534", lineHeight: 18, marginTop: 2 },
  consentRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  consentText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#3a2e1a" },
  consentNote: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 18, marginTop: 4 },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#fff5f5",
    borderRadius: 16,
    height: 54,
    borderWidth: 1,
    borderColor: "#fca5a5",
  },
  logoutBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#c0392b", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
});
