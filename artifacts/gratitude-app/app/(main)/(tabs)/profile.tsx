import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { BADGE_DEFINITIONS } from "@/constants/badges";
import RedeemModal from "@/components/RedeemModal";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Platform,
  ScrollView,
  ActivityIndicator,
  Modal,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { user, logout, updateUsername, updatePassword, requestEmailChange } = useAuth();
  const { skin } = useTheme();
  const [newUsername, setNewUsername] = useState(user?.username || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmNewPw, setShowConfirmNewPw] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [sendingEmailChange, setSendingEmailChange] = useState(false);
  const [emailChangeSent, setEmailChangeSent] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [rewards, setRewards] = useState<{
    coins: number;
    streak: number;
    totalLogs: number;
    badges: { id: string; earnedAt: string }[];
  } | null>(null);
  const [eligibleRewards, setEligibleRewards] = useState<Array<{
    item: { id: string; name: string; coinCost: number; badgeId: string | null };
    redemption: { requestedAt: string; coinsSpent: number } | null;
    badgeEarned: boolean;
  }>>([]);
  const [redeemTarget, setRedeemTarget] = useState<{
    id: string; name: string; coinCost: number;
  } | null>(null);

  useEffect(() => {
    if (user?.id) {
      AsyncStorage.getItem(`argg_avatar_${user.id}`).then((uri) => {
        if (uri) setAvatarUri(uri);
      });
    }
  }, [user?.id]);

  const fetchRewards = useCallback(async () => {
    if (!user?.id) return;
    try {
      const domain = process.env.EXPO_PUBLIC_DOMAIN;
      const base = domain ? `https://${domain}/api` : "/api";
      const [rewardsRes, eligibleRes] = await Promise.all([
        fetch(`${base}/rewards/${user.id}`),
        fetch(`${base}/rewards/eligible/${user.id}`),
      ]);
      if (rewardsRes.ok) {
        const data = await rewardsRes.json();
        setRewards({
          coins: data.coins ?? 0,
          streak: data.streak ?? 0,
          totalLogs: data.totalLogs ?? 0,
          badges: data.badges ?? [],
        });
      }
      if (eligibleRes.ok) {
        const data = await eligibleRes.json();
        setEligibleRewards(data.eligible ?? []);
      }
    } catch {}
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchRewards();
    }, [fetchRewards])
  );

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleUpdateUsername = async () => {
    if (!newUsername.trim() || newUsername.trim() === user?.username) return;
    setSavingUsername(true);
    const result = await updateUsername(newUsername.trim());
    setSavingUsername(false);
    if (result.success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast("Username updated successfully.", "success");
    } else {
      showToast(result.error || "Failed to update username.", "error");
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword) {
      showToast("Please enter both your current and new password.", "error");
      return;
    }
    if (newPassword.length < 8) {
      showToast("New password must be at least 8 characters.", "error");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast("New passwords do not match.", "error");
      return;
    }
    setSavingPassword(true);
    const result = await updatePassword(currentPassword, newPassword);
    setSavingPassword(false);
    if (result.success) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      showToast("Password updated successfully.", "success");
    } else {
      showToast(result.error || "Failed to update password.", "error");
    }
  };

  const handleEmailChangeRequest = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!newEmail.trim() || !emailRegex.test(newEmail.trim())) {
      showToast("Please enter a valid email address.", "error");
      return;
    }
    if (newEmail.trim().toLowerCase() === user?.email.toLowerCase()) {
      showToast("The new email must be different from your current one.", "error");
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
      showToast(result.error || "Failed to send confirmation email.", "error");
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await logout();
    router.replace("/(auth)/login");
  };

  const saveAvatar = async (uri: string) => {
    setAvatarUri(uri);
    await AsyncStorage.setItem(`argg_avatar_${user!.id}`, uri);
  };

  const pickFromLibrary = async () => {
    setShowAvatarModal(false);
    // Wait for the modal dismiss animation to fully complete before opening
    // the system picker — iOS silently drops the call if launched mid-animation.
    await new Promise((r) => setTimeout(r, 400));
    try {
      // Request but don't hard-gate: iOS 14+ "Limited" access returns
      // granted=false yet launchImageLibraryAsync still works.
      await ImagePicker.requestMediaLibraryPermissionsAsync();
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
        base64: true,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        await saveAvatar(`data:image/jpeg;base64,${result.assets[0].base64}`);
        showToast("Profile photo updated.", "success");
      }
    } catch {
      showToast("Could not open photo library. Check your permissions in Settings.", "error");
    }
  };

  const takePhoto = async () => {
    setShowAvatarModal(false);
    await new Promise((r) => setTimeout(r, 400));
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showToast("Please allow camera access in your device settings.", "error");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.75,
        base64: true,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        await saveAvatar(`data:image/jpeg;base64,${result.assets[0].base64}`);
        showToast("Profile photo updated.", "success");
      }
    } catch {
      showToast("Could not open camera. Check your permissions in Settings.", "error");
    }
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
          <TouchableOpacity
            style={styles.avatarWrapper}
            onPress={() => setShowAvatarModal(true)}
            activeOpacity={0.8}
          >
            <View style={styles.avatar}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <Feather name="user" size={32} color="#8B6914" />
              )}
            </View>
            <View style={styles.avatarEditBadge}>
              <Feather name="edit-2" size={11} color="#fff" />
            </View>
          </TouchableOpacity>
          <Text style={styles.displayName}>{user.username}</Text>
          <Text style={styles.emailText}>{user.email}</Text>
          {user.isAdmin && (
            <View style={styles.adminBadge}>
              <Feather name="shield" size={12} color="#8B6914" />
              <Text style={styles.adminBadgeText}>Admin</Text>
            </View>
          )}
        </View>

        {eligibleRewards.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Rewards</Text>
            {eligibleRewards.map(({ item, redemption, badgeEarned }) => {
              const canAfford = (rewards?.coins ?? 0) >= item.coinCost;
              const canRedeem = badgeEarned && canAfford && !redemption;
              return (
                <View key={item.id} style={styles.rewardRow}>
                  <View style={styles.rewardInfo}>
                    <Text style={styles.rewardName}>{item.name}</Text>
                    <Text style={styles.rewardDate}>
                      {redemption
                        ? new Date(redemption.requestedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                        : !badgeEarned
                        ? "Earn the badge to unlock"
                        : !canAfford
                        ? `Need ${item.coinCost - (rewards?.coins ?? 0)} more coins`
                        : "Ready to redeem"}
                    </Text>
                  </View>
                  {redemption ? (
                    <View style={styles.rewardUsedTag}>
                      <Text style={styles.rewardUsedText}>{item.coinCost} Coins Used</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.useCoinsBtn, !canRedeem && styles.useCoinsBtnDisabled]}
                      onPress={() => canRedeem && setRedeemTarget({ id: item.id, name: item.name, coinCost: item.coinCost })}
                      disabled={!canRedeem}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.useCoinsBtnText, !canRedeem && { opacity: 0.5 }]} numberOfLines={1}>
                        Use {item.coinCost} Coins
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {rewards !== null && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Coin Bank</Text>
            <View style={styles.coinBankRow}>
              <View style={styles.coinBankCoin}>
                <Text style={styles.coinBankLetter}>A.</Text>
              </View>
              <View style={styles.coinBankInfo}>
                <Text style={styles.coinBankCount}>{rewards.coins} coins</Text>
                <Text style={styles.coinBankSub}>
                  {rewards.streak > 0 ? `${rewards.streak}-day streak  •  ` : ""}{rewards.totalLogs} total logs
                </Text>
              </View>
            </View>
            <View style={styles.divider} />
            <Text style={[styles.cardTitle, { marginTop: 4 }]}>Badges</Text>
            <View style={styles.badgesGrid}>
              {BADGE_DEFINITIONS.map((def) => {
                const earned = rewards.badges.find((b) => b.id === def.id);
                return (
                  <View
                    key={def.id}
                    style={[
                      styles.badgePill,
                      earned
                        ? { backgroundColor: `${def.color}15`, borderColor: def.color }
                        : { backgroundColor: "#f4efe6", borderColor: "#e8e0d0" },
                    ]}
                  >
                    <Feather
                      name={def.icon as any}
                      size={16}
                      color={earned ? def.color : "#c0b090"}
                    />
                    <Text
                      style={[
                        styles.badgePillText,
                        earned ? { color: def.color } : { color: "#b0a080" },
                      ]}
                      numberOfLines={1}
                    >
                      {def.label}
                    </Text>
                    {earned && (
                      <Feather name="check-circle" size={13} color={def.color} />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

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
          <View style={styles.inputWrapper}>
            <Feather name="lock" size={16} color="#7a6a50" style={styles.inputIcon} />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="Confirm new password"
              placeholderTextColor="#b0a080"
              secureTextEntry={!showConfirmNewPw}
            />
            <TouchableOpacity onPress={() => setShowConfirmNewPw(!showConfirmNewPw)} style={styles.eyeBtn}>
              <Feather name={showConfirmNewPw ? "eye-off" : "eye"} size={16} color="#7a6a50" />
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

      {toast && (
        <View style={[styles.toastBanner, toast.type === "error" ? styles.toastError : styles.toastSuccess]}>
          <Feather name={toast.type === "error" ? "alert-circle" : "check-circle"} size={16} color={toast.type === "error" ? "#c0392b" : "#15803d"} />
          <Text style={[styles.toastText, { color: toast.type === "error" ? "#c0392b" : "#15803d" }]}>{toast.msg}</Text>
        </View>
      )}

      <Modal transparent visible={showAvatarModal} animationType="fade" onRequestClose={() => setShowAvatarModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Profile Photo</Text>
            <TouchableOpacity style={styles.pickerOption} onPress={pickFromLibrary} activeOpacity={0.75}>
              <View style={styles.pickerOptionIcon}>
                <Feather name="image" size={20} color="#8B6914" />
              </View>
              <Text style={styles.pickerOptionText}>Choose from Library</Text>
              <Feather name="chevron-right" size={18} color="#b0a080" />
            </TouchableOpacity>
            {Platform.OS !== "web" && (
              <TouchableOpacity style={styles.pickerOption} onPress={takePhoto} activeOpacity={0.75}>
                <View style={styles.pickerOptionIcon}>
                  <Feather name="camera" size={20} color="#8B6914" />
                </View>
                <Text style={styles.pickerOptionText}>Take a Photo</Text>
                <Feather name="chevron-right" size={18} color="#b0a080" />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowAvatarModal(false)} activeOpacity={0.8}>
              <Text style={styles.modalCancelText} numberOfLines={1}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal transparent visible={showLogoutModal} animationType="fade" onRequestClose={() => setShowLogoutModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Feather name="log-out" size={28} color="#c0392b" style={{ alignSelf: "center" }} />
            <Text style={styles.modalTitle}>Log out?</Text>
            <Text style={styles.modalBody}>You'll need to log back in to access your gratitude journal.</Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setShowLogoutModal(false)} activeOpacity={0.8}>
                <Text style={styles.modalCancelText} numberOfLines={1}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirmBtn} onPress={confirmLogout} activeOpacity={0.8}>
                <Text style={styles.modalConfirmText} numberOfLines={1}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {redeemTarget && user && (
        <RedeemModal
          visible
          onClose={() => setRedeemTarget(null)}
          userId={user.id}
          rewardItemId={redeemTarget.id}
          itemName={redeemTarget.name}
          coinCost={redeemTarget.coinCost}
          accentColor={skin.accent}
          btnBg={skin.btnBg}
          btnText={skin.btnText}
          onRedeemed={(newTotal) => {
            setRewards((prev) => prev ? { ...prev, coins: newTotal } : prev);
            setEligibleRewards((prev) =>
              prev.map((e) =>
                e.item.id === redeemTarget.id
                  ? { ...e, redemption: { requestedAt: new Date().toISOString(), coinsSpent: redeemTarget.coinCost } }
                  : e
              )
            );
          }}
        />
      )}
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
  avatarWrapper: {
    position: "relative",
  },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#f4efe6",
    borderWidth: 2, borderColor: "#d4c8b0",
    alignItems: "center", justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 80, height: 80, borderRadius: 40,
  },
  avatarEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#8B6914",
    borderWidth: 2,
    borderColor: "#faf7f2",
    alignItems: "center",
    justifyContent: "center",
  },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#e8e0d0",
  },
  pickerOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#f4efe6",
    alignItems: "center",
    justifyContent: "center",
  },
  pickerOptionText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#1a1006",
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
  toastBanner: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  toastSuccess: { backgroundColor: "#f0fdf4", borderColor: "#86efac" },
  toastError: { backgroundColor: "#fff5f5", borderColor: "#fca5a5" },
  toastText: { fontSize: 13, fontFamily: "Inter_500Medium", flex: 1, lineHeight: 18 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  modalCard: {
    backgroundColor: "#faf7f2",
    borderRadius: 24,
    padding: 28,
    width: "100%",
    gap: 12,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#1a1006", textAlign: "center" },
  modalBody: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50", textAlign: "center", lineHeight: 20 },
  modalButtons: { flexDirection: "row", gap: 12, marginTop: 8 },
  modalCancelBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 14,
    backgroundColor: "#f0ebe0", borderWidth: 1, borderColor: "#e8e0d0",
    alignItems: "center", justifyContent: "center",
  },
  modalCancelText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#3a2e1a", letterSpacing: 0.8, textTransform: "uppercase" },
  modalConfirmBtn: {
    flex: 1, paddingVertical: 14, borderRadius: 14,
    backgroundColor: "#c0392b", alignItems: "center", justifyContent: "center",
  },
  modalConfirmText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#ffffff", letterSpacing: 0.8, textTransform: "uppercase" },
  divider: { height: 1, backgroundColor: "#e8e0d0" },
  coinBankRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  coinBankCoin: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#f0c060",
    borderWidth: 2,
    borderColor: "#d4a017",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  coinBankLetter: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#7a4a00" },
  coinBankInfo: { flex: 1, gap: 3 },
  coinBankCount: { fontSize: 20, fontFamily: "Inter_700Bold", color: "#1a1006" },
  coinBankSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  badgesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgePillText: { fontSize: 12, fontFamily: "Inter_600SemiBold", letterSpacing: 0.3 },
  rewardRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f0ebe0",
    gap: 12,
  },
  rewardInfo: { flex: 1, gap: 3 },
  rewardName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#1a1006" },
  rewardDate: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#b0a080" },
  useCoinsBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  useCoinsBtnDisabled: { backgroundColor: "#d4c8b0" },
  useCoinsBtnText: {
    fontSize: 12, fontFamily: "Inter_600SemiBold",
    color: "#faf7f2", letterSpacing: 0.6, textTransform: "uppercase",
  },
  rewardUsedTag: {
    backgroundColor: "#f0fdf4",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#86efac",
  },
  rewardUsedText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#15803d" },
});
