import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  Animated,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const LOCAL_BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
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

function CategoryButton({ label, onPress, index }: { label: string; onPress: () => void; index: number }) {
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
        style={styles.categoryBtn}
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
  const { user, logout } = useAuth();
  const { currentDailyBg, todayEntry } = useApp();
  const [remotePhotoUrl, setRemotePhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    const base = getApiBase();
    if (!base) return;
    fetch(`${base}/photos/today`)
      .then((r) => r.json())
      .then((data) => {
        if (data.photo?.id) {
          setRemotePhotoUrl(`${base}/photos/${data.photo.id}/serve`);
        }
      })
      .catch(() => {});
  }, []);

  const bgSource = remotePhotoUrl
    ? { uri: remotePhotoUrl }
    : LOCAL_BACKGROUNDS[currentDailyBg];

  const handleCategorySelect = async (category: typeof CATEGORIES[number]["id"]) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(main)/entry", params: { category } });
  };

  const isAlreadyLogged = !!todayEntry;

  return (
    <ImageBackground source={bgSource} style={styles.bg} resizeMode="cover">
      <GradientOverlay />

      <View style={[styles.topBar, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 8) }]}>
        <TouchableOpacity onPress={() => router.push("/(main)/log")} style={styles.topBtn} testID="menu-log-btn">
          <Feather name="list" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.arggTitle}>ARGG</Text>
        <TouchableOpacity onPress={() => router.push("/(main)/profile")} style={styles.topBtn} testID="profile-btn">
          <Feather name="user" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) },
        ]}
        scrollEnabled={false}
        style={{ flex: 1 }}
      >
        {isAlreadyLogged ? (
          <View style={styles.alreadyLoggedContainer}>
            <Text style={styles.alreadyLoggedTitle}>You've logged your gratitude today.</Text>
            <Text style={styles.alreadyLoggedSub}>Come back tomorrow for a fresh moment.</Text>
            <TouchableOpacity style={styles.viewLogBtn} onPress={() => router.push("/(main)/log")}>
              <Text style={styles.viewLogBtnText}>View your log</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.promptContainer}>
            <View style={styles.promptCard}>
              <Text style={styles.promptLabel}>I'm grateful for yesterday because...</Text>
            </View>
            <View style={styles.categoriesContainer}>
              {CATEGORIES.map((cat, i) => (
                <CategoryButton
                  key={cat.id}
                  label={cat.label}
                  onPress={() => handleCategorySelect(cat.id)}
                  index={i}
                />
              ))}
            </View>
          </View>
        )}

        {user?.isAdmin && (
          <TouchableOpacity style={styles.adminBtn} onPress={() => router.push("/(main)/admin")}>
            <Feather name="settings" size={16} color="rgba(255,255,255,0.8)" />
            <Text style={styles.adminBtnText}>Admin</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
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
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
    borderRadius: 20,
  },
  arggTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    letterSpacing: 6,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  content: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    gap: 16,
  },
  promptContainer: { gap: 14 },
  promptCard: {
    backgroundColor: "rgba(0,0,0,0.35)",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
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
    backgroundColor: "rgba(0,0,0,0.38)",
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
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
    backgroundColor: "rgba(0,0,0,0.38)",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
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
  viewLogBtn: {
    marginTop: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  viewLogBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
  },
  adminBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  adminBtnText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.8)",
  },
});
