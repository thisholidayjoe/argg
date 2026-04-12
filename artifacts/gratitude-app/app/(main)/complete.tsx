import { useApp, MoodType } from "@/context/AppContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  Animated,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
];

function MoodButton({ mood, selected, onPress, icon, label, accentColor }: { mood: MoodType; selected: boolean; onPress: () => void; icon: string; label: string; accentColor: string }) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => Animated.spring(scale, { toValue: 0.9, useNativeDriver: true }).start();
  const handlePressOut = () => Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        style={[
          styles.moodBtn,
          selected && { backgroundColor: `${accentColor}30`, borderColor: accentColor },
        ]}
        testID={`mood-btn-${mood}`}
      >
        <Feather name={icon as any} size={32} color={selected ? accentColor : "rgba(255,255,255,0.85)"} />
        <Text style={[styles.moodLabel, selected && { color: accentColor }]} numberOfLines={1}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function CompleteScreen() {
  const insets = useSafeAreaInsets();
  const { entryId } = useLocalSearchParams<{ entryId: string }>();
  const { updateEntryMood, getDailyQuote, currentDailyBg } = useApp();
  const { skin } = useTheme();
  const [selectedMood, setSelectedMood] = useState<MoodType>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmKey, setConfirmKey] = useState(0);
  const confirmFade = useRef(new Animated.Value(0)).current;
  const quote = getDailyQuote();
  const bgImage = BACKGROUNDS[currentDailyBg];

  useEffect(() => {
    if (confirmKey === 0) return;
    confirmFade.setValue(0);
    Animated.timing(confirmFade, {
      toValue: 1,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [confirmKey]);

  const handleMood = async (mood: MoodType) => {
    if (!entryId || isSaving) return;
    setIsSaving(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedMood(mood);
    setConfirmKey((k) => k + 1);
    await updateEntryMood(entryId, mood);
    setIsSaving(false);
  };

  return (
    <ImageBackground source={bgImage} style={styles.bg} resizeMode="cover">
      <GradientOverlay />

      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 8) }]}>
        <TouchableOpacity onPress={() => router.replace("/(main)/(tabs)/home")} style={styles.topBtn} testID="close-btn">
          <Feather name="x" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.arggTitle}>ARGG</Text>
        <View style={{ width: 40 }} />
      </View>

      <View
        style={[
          styles.content,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 24) },
        ]}
      >
        <View style={styles.mainCard}>
          <Feather name="sun" size={32} color="#f0c060" style={{ alignSelf: "center" }} />
          <Text style={styles.headline}>Something wonderful will happen today.</Text>
          <Text style={styles.subhead}>Don't miss it.</Text>

          {quote && (
            <View style={styles.quoteBox}>
              <Text style={styles.quoteText}>"{quote.text}"</Text>
              {quote.author ? <Text style={styles.quoteAuthor}>— {quote.author}</Text> : null}
            </View>
          )}

          <View style={styles.divider} />

          <Text style={styles.moodPrompt}>One more thing. How are you feeling today?</Text>

          <View style={styles.moodRow}>
            <MoodButton mood="happy" selected={selectedMood === "happy"} onPress={() => handleMood("happy")} icon="smile" label="Good" accentColor={skin.accent} />
            <MoodButton mood="neutral" selected={selectedMood === "neutral"} onPress={() => handleMood("neutral")} icon="meh" label="Okay" accentColor={skin.accent} />
            <MoodButton mood="sad" selected={selectedMood === "sad"} onPress={() => handleMood("sad")} icon="frown" label="Hard" accentColor={skin.accent} />
          </View>

          {selectedMood && (
            <Animated.Text style={[styles.moodConfirm, { opacity: confirmFade }]}>
              {confirmKey > 1 ? "Updated. Tap any icon to change." : "Saved. Tap any icon to change."}
            </Animated.Text>
          )}
        </View>

        <TouchableOpacity
          style={[styles.doneBtn, { backgroundColor: skin.btnBg }]}
          onPress={() => router.replace("/(main)/(tabs)/home")}
          testID="done-btn"
        >
          <Text style={[styles.doneBtnText, { color: skin.btnText }]} numberOfLines={1}>Done</Text>
        </TouchableOpacity>
      </View>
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
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    gap: 14,
  },
  mainCard: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    gap: 12,
  },
  headline: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
    marginTop: 4,
  },
  subhead: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
  },
  quoteBox: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    gap: 6,
  },
  quoteText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#ffffff",
    fontStyle: "italic",
    lineHeight: 22,
  },
  quoteAuthor: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.7)",
    textAlign: "right",
  },
  divider: { height: 1, backgroundColor: "rgba(255,255,255,0.15)" },
  moodPrompt: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
  },
  moodRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
  },
  moodBtn: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  moodBtnSelected: {
    backgroundColor: "rgba(240,192,96,0.2)",
    borderColor: "#8B6914",
  },
  moodLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
  },
  moodLabelSelected: { color: "#f0c060" },
  moodConfirm: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    fontStyle: "italic",
  },
  doneBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 16,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 1, textTransform: "uppercase", textAlign: "center" },
});
