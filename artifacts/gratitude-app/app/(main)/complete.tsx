import { useApp, MoodType } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { GradientOverlay } from "@/components/GradientOverlay";
import { BADGE_DEFINITIONS } from "@/constants/badges";
import RedeemModal from "@/components/RedeemModal";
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
  Image,
  Dimensions,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");

const BACKGROUNDS = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
  require("@/assets/images/daily_bg_4.png"),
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
        style={[styles.moodBtn, selected && { backgroundColor: `${accentColor}30`, borderColor: accentColor }]}
        testID={`mood-btn-${mood}`}
      >
        <Feather name={icon as any} size={32} color={selected ? accentColor : "rgba(255,255,255,0.85)"} />
        <Text style={[styles.moodLabel, selected && { color: accentColor }]} numberOfLines={1}>{label}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function CoinAnimation({ onDone }: { onDone: () => void }) {
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.15, useNativeDriver: true, tension: 200, friction: 8 }),
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 8 }),
      ]),
      Animated.timing(translateY, {
        toValue: -(SCREEN_HEIGHT * 0.75),
        duration: 1800,
        useNativeDriver: true,
        delay: 300,
      }),
      Animated.sequence([
        Animated.delay(800),
        Animated.timing(opacity, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
    ]).start(() => onDone());
  }, []);

  return (
    <Animated.View
      style={[
        styles.coinWrapper,
        { transform: [{ translateY }, { scale }], opacity },
      ]}
      pointerEvents="none"
    >
      <View style={styles.coin}>
        <Text style={styles.coinText}>A.</Text>
      </View>
    </Animated.View>
  );
}

function BadgeModal({
  badgeId,
  onDismiss,
}: {
  badgeId: string;
  onDismiss: () => void;
}) {
  const { skin } = useTheme();
  const def = BADGE_DEFINITIONS.find((b) => b.id === badgeId);
  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 180, friction: 9 }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  }, []);

  if (!def) return null;

  return (
    <Modal transparent animationType="none" visible onRequestClose={onDismiss}>
      <Animated.View style={[styles.badgeOverlay, { opacity: opacityAnim }]}>
        <Animated.View style={[styles.badgeCard, { transform: [{ scale: scaleAnim }] }]}>
          <View style={[styles.badgeIcon, { backgroundColor: `${def.color}22`, borderColor: def.color }]}>
            <Feather name={def.icon as any} size={36} color={def.color} />
          </View>
          <Text style={styles.badgeEarnedLabel}>Badge Unlocked</Text>
          <Text style={styles.badgeName}>{def.label}</Text>
          <Text style={styles.badgeDesc}>{def.description}</Text>
          <TouchableOpacity
            style={[styles.badgeBtn, { backgroundColor: skin.btnBg }]}
            onPress={onDismiss}
            activeOpacity={0.85}
          >
            <Text style={[styles.badgeBtnText, { color: skin.btnText }]}>Nice</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

export default function CompleteScreen() {
  const insets = useSafeAreaInsets();
  const { entryId, coinsEarned, newBadges: newBadgesParam } = useLocalSearchParams<{
    entryId: string;
    coinsEarned?: string;
    newBadges?: string;
  }>();
  const { updateEntryMood, getDailyQuote, currentDailyBg } = useApp();
  const { user } = useAuth();
  const { skin } = useTheme();
  const [selectedMood, setSelectedMood] = useState<MoodType>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmKey, setConfirmKey] = useState(0);
  const confirmFade = useRef(new Animated.Value(0)).current;
  const quote = getDailyQuote();
  const bgImage = BACKGROUNDS[currentDailyBg];

  const earned = parseInt(coinsEarned ?? "0", 10);
  const pendingBadges: string[] = (() => {
    try { return JSON.parse(newBadgesParam ?? "[]"); } catch { return []; }
  })();

  const [showCoin, setShowCoin] = useState(earned > 0);
  const [toastVisible, setToastVisible] = useState(false);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const [badgeQueue, setBadgeQueue] = useState<string[]>([]);
  const [currentBadge, setCurrentBadge] = useState<string | null>(null);
  const [eligibleRewards, setEligibleRewards] = useState<Array<{
    item: { id: string; name: string; coinCost: number; badgeId: string | null };
    redemption: { requestedAt: string } | null;
  }>>([]);

  useEffect(() => {
    if (confirmKey === 0) return;
    confirmFade.setValue(0);
    Animated.timing(confirmFade, { toValue: 1, duration: 280, useNativeDriver: true }).start();
  }, [confirmKey]);

  useEffect(() => {
    if (earned > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (user?.id && pendingBadges.length > 0) {
      const domain = process.env.EXPO_PUBLIC_DOMAIN;
      const base = domain ? `https://${domain}/api` : "/api";
      fetch(`${base}/rewards/eligible/${user.id}`)
        .then((r) => r.json())
        .then((d) => setEligibleRewards(d.eligible ?? []))
        .catch(() => {});
    }
  }, []);

  const handleCoinDone = () => {
    setShowCoin(false);
    setToastVisible(true);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(2600),
      Animated.timing(toastOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => {
      setToastVisible(false);
      if (pendingBadges.length > 0) {
        setBadgeQueue(pendingBadges);
        setCurrentBadge(pendingBadges[0]);
      }
    });
  };

  const handleBadgeDismiss = () => {
    const remaining = badgeQueue.slice(1);
    setBadgeQueue(remaining);
    setCurrentBadge(remaining.length > 0 ? remaining[0] : null);
    if (remaining.length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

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
        <Image source={require("@/assets/images/argg-logo-white.png")} style={styles.arggLogo} resizeMode="contain" />
        <View style={{ width: 40 }} />
      </View>

      <View style={[styles.content, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 24) }]}>
        <View style={styles.mainCard}>
          <Feather name="sun" size={32} color="#f0c060" style={{ alignSelf: "center" }} />
          <Text style={styles.headline}>Something wonderful will happen today too.</Text>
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

      {showCoin && <CoinAnimation onDone={handleCoinDone} />}

      {toastVisible && (
        <Animated.View style={[styles.toast, { opacity: toastOpacity }]} pointerEvents="none">
          <View style={styles.coinSmall}>
            <Text style={styles.coinSmallText}>A.</Text>
          </View>
          <Text style={styles.toastText}>
            You earned an A.R.G.G. coin! Log every day to increase your bank and earn prizes.
          </Text>
        </Animated.View>
      )}

      {currentBadge && (() => {
        const eligibleEntry = eligibleRewards.find(
          (e) => e.item.badgeId === currentBadge && e.redemption === null
        );
        if (eligibleEntry) {
          return (
            <RedeemModal
              visible
              onClose={handleBadgeDismiss}
              userId={user?.id ?? ""}
              rewardItemId={eligibleEntry.item.id}
              itemName={eligibleEntry.item.name}
              coinCost={eligibleEntry.item.coinCost}
              accentColor={skin.accent}
              btnBg={skin.btnBg}
              btnText={skin.btnText}
              onRedeemed={() => {}}
            />
          );
        }
        return <BadgeModal badgeId={currentBadge} onDismiss={handleBadgeDismiss} />;
      })()}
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
  arggLogo: { width: 100, height: 32 },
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
  moodRow: { flexDirection: "row", justifyContent: "center", gap: 16 },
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
  moodLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    textAlign: "center",
  },
  moodConfirm: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    fontStyle: "italic",
  },
  doneBtn: {
    borderRadius: 16,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  doneBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },

  coinWrapper: {
    position: "absolute",
    bottom: 80,
    left: SCREEN_WIDTH / 2 - 36,
    zIndex: 100,
  },
  coin: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#f0c060",
    borderWidth: 3,
    borderColor: "#d4a017",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#f0c060",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 16,
    elevation: 12,
  },
  coinText: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#7a4a00",
  },

  toast: {
    position: "absolute",
    bottom: 160,
    left: 20,
    right: 20,
    backgroundColor: "rgba(0,0,0,0.75)",
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(240,192,96,0.4)",
    zIndex: 99,
  },
  coinSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f0c060",
    borderWidth: 2,
    borderColor: "#d4a017",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  coinSmallText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: "#7a4a00",
  },
  toastText: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#ffffff",
    lineHeight: 18,
  },

  badgeOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  badgeCard: {
    backgroundColor: "#faf7f2",
    borderRadius: 28,
    padding: 32,
    width: "100%",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  badgeIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  badgeEarnedLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#b0a080",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  badgeName: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  badgeDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
    textAlign: "center",
    lineHeight: 20,
  },
  badgeBtn: {
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 14,
    alignItems: "center",
  },
  badgeBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
