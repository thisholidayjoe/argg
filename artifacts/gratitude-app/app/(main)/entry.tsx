import { useApp, GratitudeCategory, getTodayString } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  TextInput,
  Platform,
  ActivityIndicator,
  Animated,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
  require("@/assets/images/daily_bg_4.png"),
];

const CATEGORY_CONFIG: Record<GratitudeCategory, {
  label: string;
  editLabel: string;
  gratitudePlaceholder: string;
}> = {
  adventure: {
    label: "Congrats! We'll log this gratitude as Adventure.",
    editLabel: "Edit your Adventure entry.",
    gratitudePlaceholder: "Describe what you learned or tried...",
  },
  romance: {
    label: "Congrats! We'll log this gratitude as Romance.",
    editLabel: "Edit your Romance entry.",
    gratitudePlaceholder: "Describe the simple pleasure you found...",
  },
  grit: {
    label: "Congrats! We'll log this gratitude as Grit.",
    editLabel: "Edit your Grit entry.",
    gratitudePlaceholder: "Describe what you pushed through...",
  },
  grace: {
    label: "Congrats! We'll log this gratitude as Grace.",
    editLabel: "Edit your Grace entry.",
    gratitudePlaceholder: "Describe the forgiveness you gave or received...",
  },
};

const REASON_PLACEHOLDER = "Why are you grateful for this?";

export default function EntryScreen() {
  const insets = useSafeAreaInsets();
  const { category, entryId, initialText, initialReason } = useLocalSearchParams<{
    category: GratitudeCategory;
    entryId?: string;
    initialText?: string;
    initialReason?: string;
  }>();
  const { user } = useAuth();
  const { addEntry, updateEntry, currentDailyBg } = useApp();
  const { skin } = useTheme();
  const isEditMode = !!entryId;
  const [text, setText] = useState(initialText ?? "");
  const [reason, setReason] = useState(initialReason ?? "");
  const [loading, setLoading] = useState(false);
  const bgImage = BACKGROUNDS[currentDailyBg];

  const config = category ? CATEGORY_CONFIG[category] : CATEGORY_CONFIG.adventure;
  const canSave = text.trim().length > 0 && reason.trim().length > 0;

  const handleSave = async () => {
    if (!canSave) return;
    setLoading(true);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    if (isEditMode) {
      await updateEntry(entryId!, { text: text.trim(), reason: reason.trim() });
      setLoading(false);
      router.replace("/(main)/(tabs)/log");
    } else {
      if (!user) { setLoading(false); return; }
      const result = await addEntry({
        userId: user.id,
        date: getTodayString(),
        category: category || "adventure",
        text: text.trim(),
        reason: reason.trim(),
        mood: null,
      });
      setLoading(false);
      router.replace({
        pathname: "/(main)/complete",
        params: {
          entryId: result.entry.id,
          coinsEarned: result.coinsEarned,
          newBadges: JSON.stringify(result.newBadges),
        },
      });
    }
  };

  return (
    <ImageBackground source={bgImage} style={styles.bg} resizeMode="cover">
      <GradientOverlay />

      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 8) }]}>
        <TouchableOpacity
          onPress={() => (isEditMode ? router.replace("/(main)/(tabs)/log") : router.back())}
          style={styles.topBtn}
          testID="close-btn"
        >
          <Feather name="x" size={22} color="#fff" />
        </TouchableOpacity>
        <Image source={require("@/assets/images/argg-logo-white.png")} style={styles.arggLogo} resizeMode="contain" />
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) },
        ]}
        bottomOffset={20}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.entryCard}>
          <Text style={styles.cardLabel}>
            {isEditMode ? config.editLabel : config.label}
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Gratitude</Text>
            <TextInput
              style={styles.textArea}
              value={text}
              onChangeText={setText}
              placeholder={config.gratitudePlaceholder}
              placeholderTextColor="rgba(255,255,255,0.45)"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus
              testID="gratitude-input"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Reason</Text>
            <TextInput
              style={styles.textArea}
              value={reason}
              onChangeText={setReason}
              placeholder={REASON_PLACEHOLDER}
              placeholderTextColor="rgba(255,255,255,0.45)"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              testID="reason-input"
            />
          </View>

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => (isEditMode ? router.replace("/(main)/(tabs)/log") : router.back())}
              activeOpacity={0.8}
            >
              <Feather name={isEditMode ? "x" : "arrow-left"} size={18} color="rgba(255,255,255,0.8)" />
              <Text style={styles.backBtnText} numberOfLines={1}>{isEditMode ? "Cancel" : "Back"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.logBtn, { backgroundColor: skin.btnBg }, (!canSave || loading) && styles.logBtnDisabled]}
              onPress={handleSave}
              disabled={!canSave || loading}
              activeOpacity={0.85}
              testID="log-it-btn"
            >
              {loading ? (
                <ActivityIndicator color={skin.btnText} size="small" />
              ) : (
                <>
                  <Text style={[styles.logBtnText, { color: skin.btnText }]} numberOfLines={1}>
                    {isEditMode ? "Save Changes" : "Log It"}
                  </Text>
                  <Feather name="check" size={18} color={skin.btnText} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  topBtn: {
    width: 40, height: 40, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.25)", borderRadius: 20,
  },
  arggLogo: {
    width: 100, height: 32,
  },
  content: {
    flexGrow: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
  },
  entryCard: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    gap: 14,
  },
  cardLabel: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    lineHeight: 24,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  textArea: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    padding: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#ffffff",
    minHeight: 100,
    maxHeight: 160,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  backBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.8)", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
  logBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: "#8B6914",
    borderRadius: 14,
  },
  logBtnDisabled: { opacity: 0.5 },
  logBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
});
