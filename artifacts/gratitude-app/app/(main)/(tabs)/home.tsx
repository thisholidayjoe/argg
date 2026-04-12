import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { WelcomeTutorial } from "@/components/WelcomeTutorial";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import React, { useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LOCAL_BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
  require("@/assets/images/daily_bg_4.png"),
];

const CATEGORIES = [
  { id: "adventure" as const, label: "I learned/tried something new" },
  { id: "romance" as const, label: "I found rest in a simple pleasure" },
  { id: "grit" as const, label: "I pushed through something hard" },
  { id: "grace" as const, label: "I gave or received forgiveness" },
];

function getApiBase() {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) return "";
  return `https://${domain}/api`;
}

function CategoryButton({
  label,
  onPress,
  index,
  glassStyle,
}: {
  label: string;
  onPress: () => void;
  index: number;
  glassStyle: { backgroundColor: string; borderColor: string };
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scale, { toValue: 0.97, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        style={[styles.categoryBtn, glassStyle]}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        testID={`category-btn-${index}`}
      >
        <Text style={styles.categoryBtnText}>{label}</Text>
        <Feather name="chevron-right" size={16} color="rgba(255,255,255,0.7)" />
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { currentDailyBg, todayEntry } = useApp();
  const { skin } = useTheme();
  const glassStyle = { backgroundColor: skin.bg, borderColor: skin.border };
  const glassNestedStyle = { backgroundColor: skin.bgNested, borderColor: skin.borderNested };
  const [bgOverride, setBgOverride] = useState<any>(null);
  const [bgOverrideError, setBgOverrideError] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    const key = `argg_tutorial_seen_${user.id}`;
    AsyncStorage.getItem(key).then((seen) => {
      if (!seen) setShowTutorial(true);
    });
  }, [user?.id]);

  const handleTutorialDone = async () => {
    if (!user?.id) return;
    await AsyncStorage.setItem(`argg_tutorial_seen_${user.id}`, "1");
    setShowTutorial(false);
  };

  useEffect(() => {
    const base = getApiBase();
    if (!base) return;
    fetch(`${base}/photos/today`)
      .then((r) => r.json())
      .then((data) => {
        if (data.photo?.type === "uploaded") {
          setBgOverrideError(false);
          setBgOverride({ uri: `${base}/photos/${data.photo.id}/serve` });
        } else if (data.photo?.type === "builtin") {
          const idx = parseInt(data.photo.builtinId.replace("builtin_", "")) - 1;
          setBgOverride(LOCAL_BACKGROUNDS[idx] ?? LOCAL_BACKGROUNDS[0]);
        }
      })
      .catch(() => {});
  }, []);

  const bgSource = (bgOverride && !bgOverrideError)
    ? bgOverride
    : LOCAL_BACKGROUNDS[currentDailyBg];

  const handleCategorySelect = async (category: typeof CATEGORIES[number]["id"]) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(main)/entry", params: { category } });
  };

  const isAlreadyLogged = !!todayEntry;

  return (
    <>
    <WelcomeTutorial visible={showTutorial} onDone={handleTutorialDone} />
    <View style={styles.bg}>
      <Image
        source={bgSource}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onError={() => setBgOverrideError(true)}
      />
      <GradientOverlay />

      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 8) }]}>
        <Image
          source={require("@/assets/images/argg-logo-white.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>

      <View
        style={[
          styles.content,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) },
        ]}
      >
        {isAlreadyLogged && !showMore ? (
          <View style={[styles.alreadyLoggedContainer, glassStyle]}>
            <Text style={styles.alreadyLoggedTitle}>You've logged your gratitude today.</Text>
            <Text style={styles.alreadyLoggedSub}>Every moment of gratitude counts.</Text>
            <View style={styles.loggedBtnRow}>
              <TouchableOpacity
                style={[styles.logMoreBtn, glassNestedStyle]}
                onPress={() => setShowMore(true)}
              >
                <Text style={[styles.logMoreBtnText, { color: skin.accent }]} numberOfLines={1}>Log more</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.viewLogBtn, glassNestedStyle]}
                onPress={() => router.navigate("/(main)/(tabs)/log")}
              >
                <Text style={styles.viewLogBtnText} numberOfLines={1}>View log</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.promptContainer}>
            <View style={[styles.promptCard, glassStyle]}>
              <Text style={styles.promptLabel}>I'm grateful for yesterday because...</Text>
            </View>
            <View style={styles.categoriesContainer}>
              {CATEGORIES.map((cat, i) => (
                <CategoryButton
                  key={cat.id}
                  label={cat.label}
                  onPress={() => handleCategorySelect(cat.id)}
                  index={i}
                  glassStyle={glassStyle}
                />
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
    </>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  topBar: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  logoImage: {
    width: 220,
    height: 103,
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    gap: 16,
  },
  promptContainer: { gap: 14 },
  promptCard: {
    backgroundColor: "rgba(72,209,170,0.22)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: "rgba(72,209,170,0.45)",
  },
  promptLabel: {
    fontSize: 22,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    lineHeight: 30,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  categoriesContainer: { gap: 10 },
  categoryBtn: {
    backgroundColor: "rgba(72,209,170,0.22)",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "rgba(72,209,170,0.45)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#ffffff",
    flex: 1,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  alreadyLoggedContainer: {
    backgroundColor: "rgba(72,209,170,0.22)",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(72,209,170,0.45)",
    gap: 10,
  },
  alreadyLoggedTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  alreadyLoggedSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
  },
  loggedBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    alignSelf: "stretch",
  },
  logMoreBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logMoreBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
  },
  viewLogBtn: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  viewLogBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
  },
});
