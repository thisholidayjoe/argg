import { useApp, GratitudeCategory } from "@/context/AppContext";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
];

const CATEGORY_CONFIG: Record<GratitudeCategory, { label: string; placeholder: string }> = {
  adventure: {
    label: "Congrats! Let's categorize that as the Adventure of life.",
    placeholder: "Describe what you learned/tried and why you're grateful for it...",
  },
  romance: {
    label: "Congrats! Let's categorize that as the Romance of life.",
    placeholder: "Describe the simple pleasure and why you're grateful for it...",
  },
  grit: {
    label: "Congrats! Let's categorize that as the Grit of life.",
    placeholder: "Describe what was hard and why you're grateful for it...",
  },
  grace: {
    label: "Congrats! Let's categorize that as the Grace of life.",
    placeholder: "Describe the forgiveness you gave/received and why you're grateful for it...",
  },
};

export default function EntryScreen() {
  const insets = useSafeAreaInsets();
  const { category } = useLocalSearchParams<{ category: GratitudeCategory }>();
  const { user } = useAuth();
  const { addEntry, currentDailyBg } = useApp();
  const { skin } = useTheme();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const bgImage = BACKGROUNDS[currentDailyBg];

  const config = category ? CATEGORY_CONFIG[category] : CATEGORY_CONFIG.adventure;

  const handleLogIt = async () => {
    if (!text.trim()) return;
    if (!user) return;
    setLoading(true);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const entry = await addEntry({
      userId: user.id,
      date: new Date().toISOString().split("T")[0],
      category: category || "adventure",
      text: text.trim(),
      mood: null,
    });
    setLoading(false);
    router.replace({ pathname: "/(main)/complete", params: { entryId: entry.id } });
  };

  return (
    <ImageBackground source={bgImage} style={styles.bg} resizeMode="cover">
      <GradientOverlay />

      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 8) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.topBtn} testID="close-btn">
          <Feather name="x" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.arggTitle}>ARGG</Text>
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
          <Text style={styles.cardLabel}>{config.label}</Text>

          <TextInput
            style={styles.textArea}
            value={text}
            onChangeText={setText}
            placeholder={config.placeholder}
            placeholderTextColor="rgba(255,255,255,0.45)"
            multiline
            numberOfLines={6}
            textAlignVertical="top"
            autoFocus
            testID="gratitude-input"
          />

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.back()}
              activeOpacity={0.8}
            >
              <Feather name="arrow-left" size={18} color="rgba(255,255,255,0.8)" />
              <Text style={styles.backBtnText} numberOfLines={1}>Back</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.logBtn, { backgroundColor: skin.btnBg }, (!text.trim() || loading) && styles.logBtnDisabled]}
              onPress={handleLogIt}
              disabled={!text.trim() || loading}
              activeOpacity={0.85}
              testID="log-it-btn"
            >
              {loading ? (
                <ActivityIndicator color={skin.btnText} size="small" />
              ) : (
                <>
                  <Text style={[styles.logBtnText, { color: skin.btnText }]} numberOfLines={1}>Log It</Text>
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
  arggTitle: {
    fontSize: 22, fontFamily: "Inter_700Bold", color: "#ffffff", letterSpacing: 6,
    textShadowColor: "rgba(0,0,0,0.5)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8,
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
    gap: 16,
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
  textArea: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
    padding: 16,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#ffffff",
    minHeight: 140,
    maxHeight: 220,
  },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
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
