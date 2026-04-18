import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Confetti from "@/components/Confetti";

type Shipping = {
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  zip: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  userId: string;
  rewardItemId: string;
  itemName: string;
  coinCost: number;
  accentColor?: string;
  btnBg?: string;
  btnText?: string;
  onRedeemed?: (totalCoins: number) => void;
};

function getApiBase() {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  return domain ? `https://${domain}/api` : "/api";
}

const EMPTY: Shipping = {
  firstName: "", lastName: "",
  address1: "", address2: "",
  city: "", state: "", zip: "",
};

type Stage = "form" | "submitting" | "success";

export default function RedeemModal({
  visible, onClose, userId, rewardItemId,
  itemName, coinCost,
  accentColor = "#8B6914",
  btnBg = "#8B6914",
  btnText = "#faf7f2",
  onRedeemed,
}: Props) {
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState<Shipping>(EMPTY);
  const [stage, setStage] = useState<Stage>("form");
  const [error, setError] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  const set = (key: keyof Shipping) => (val: string) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const canSubmit =
    form.firstName.trim() && form.lastName.trim() &&
    form.address1.trim() && form.city.trim() &&
    form.state.trim() && form.zip.trim();

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setError(null);
    setStage("submitting");
    try {
      const res = await fetch(`${getApiBase()}/rewards/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          rewardItemId,
          shipping: {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            address1: form.address1.trim(),
            address2: form.address2.trim() || undefined,
            city: form.city.trim(),
            state: form.state.trim(),
            zip: form.zip.trim(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setStage("form");
        return;
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowConfetti(true);
      setStage("success");
      onRedeemed?.(data.totalCoins ?? 0);
    } catch {
      setError("Could not connect. Please check your connection and try again.");
      setStage("form");
    }
  };

  const handleClose = () => {
    setForm(EMPTY);
    setError(null);
    setStage("form");
    setShowConfetti(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          {showConfetti && <Confetti />}

          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {stage === "success" ? "You're all set!" : "Claim Your Reward"}
            </Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="x" size={20} color="#7a6a50" />
            </TouchableOpacity>
          </View>

          {stage === "success" ? (
            <View style={styles.successContent}>
              <View style={[styles.successIcon, { borderColor: accentColor }]}>
                <Feather name="package" size={36} color={accentColor} />
              </View>
              <Text style={styles.successHeadline}>We'll get it shipped in the next 3 business days.</Text>
              <Text style={styles.successSub}>Keep logging to earn more coins and unlock future rewards.</Text>
              <TouchableOpacity
                style={[styles.submitBtn, { backgroundColor: btnBg }]}
                onPress={handleClose}
                activeOpacity={0.85}
              >
                <Text style={[styles.submitBtnText, { color: btnText }]} numberOfLines={1}>Done</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.formContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.heroBanner}>
                <View style={[styles.heroCoin, { borderColor: accentColor }]}>
                  <Text style={[styles.heroCoinText, { color: "#7a4a00" }]}>A.</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroTitle}>Congrats! You made a new gratitude habit.</Text>
                  <Text style={styles.heroSub}>
                    Enter your mailing address and we'll send you an A.R.G.G. hat.
                  </Text>
                  <Text style={[styles.heroCost, { color: accentColor }]}>
                    (Uses {coinCost} A.R.G.G. Coins)
                  </Text>
                </View>
              </View>

              {error && (
                <View style={styles.errorBanner}>
                  <Feather name="alert-circle" size={15} color="#c0392b" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <View style={styles.row}>
                <View style={[styles.fieldWrap, { flex: 1 }]}>
                  <Text style={styles.label}>First Name *</Text>
                  <TextInput style={styles.input} value={form.firstName} onChangeText={set("firstName")} placeholder="Jane" placeholderTextColor="#b0a080" autoCapitalize="words" />
                </View>
                <View style={[styles.fieldWrap, { flex: 1 }]}>
                  <Text style={styles.label}>Last Name *</Text>
                  <TextInput style={styles.input} value={form.lastName} onChangeText={set("lastName")} placeholder="Smith" placeholderTextColor="#b0a080" autoCapitalize="words" />
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Address Line 1 *</Text>
                <TextInput style={styles.input} value={form.address1} onChangeText={set("address1")} placeholder="123 Maple St" placeholderTextColor="#b0a080" autoCapitalize="words" />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.label}>Address Line 2</Text>
                <TextInput style={styles.input} value={form.address2} onChangeText={set("address2")} placeholder="Apt, suite, unit (optional)" placeholderTextColor="#b0a080" autoCapitalize="words" />
              </View>

              <View style={styles.row}>
                <View style={[styles.fieldWrap, { flex: 2 }]}>
                  <Text style={styles.label}>City *</Text>
                  <TextInput style={styles.input} value={form.city} onChangeText={set("city")} placeholder="Austin" placeholderTextColor="#b0a080" autoCapitalize="words" />
                </View>
                <View style={[styles.fieldWrap, { flex: 1 }]}>
                  <Text style={styles.label}>State / Province *</Text>
                  <TextInput style={styles.input} value={form.state} onChangeText={set("state")} placeholder="TX" placeholderTextColor="#b0a080" autoCapitalize="characters" />
                </View>
              </View>

              <View style={styles.fieldWrap}>
                <Text style={styles.label}>ZIP / Postal Code *</Text>
                <TextInput style={styles.input} value={form.zip} onChangeText={set("zip")} placeholder="78701" placeholderTextColor="#b0a080" keyboardType="numbers-and-punctuation" />
              </View>

              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  { backgroundColor: btnBg },
                  (!canSubmit || stage === "submitting") && styles.submitBtnDisabled,
                ]}
                onPress={handleSubmit}
                disabled={!canSubmit || stage === "submitting"}
                activeOpacity={0.85}
              >
                {stage === "submitting" ? (
                  <ActivityIndicator color={btnText} size="small" />
                ) : (
                  <Text style={[styles.submitBtnText, { color: btnText }]} numberOfLines={1}>
                    Use {coinCost} Coins {"&"} Enter
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#faf7f2",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "92%",
    borderTopWidth: 1,
    borderColor: "#e8e0d0",
    overflow: "hidden",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e8e0d0",
  },
  sheetTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#1a1006" },
  closeBtn: {
    width: 32, height: 32, alignItems: "center", justifyContent: "center",
    backgroundColor: "#f0ebe0", borderRadius: 16,
  },
  formContent: { padding: 24, gap: 16 },
  heroBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    backgroundColor: "#fffbf0",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8d88a",
  },
  heroCoin: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: "#f0c060", borderWidth: 2,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  heroCoinText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  heroTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#1a1006", lineHeight: 21 },
  heroSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 18, marginTop: 4 },
  heroCost: { fontSize: 13, fontFamily: "Inter_600SemiBold", marginTop: 6 },
  errorBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#fff5f5", borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: "#fca5a5",
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#c0392b", lineHeight: 18 },
  row: { flexDirection: "row", gap: 12 },
  fieldWrap: { gap: 6 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#7a6a50", letterSpacing: 0.3 },
  input: {
    backgroundColor: "#ffffff",
    borderRadius: 12, borderWidth: 1, borderColor: "#d4c8b0",
    paddingHorizontal: 14, height: 46,
    fontSize: 15, fontFamily: "Inter_400Regular", color: "#1a1006",
  },
  submitBtn: {
    borderRadius: 14, height: 52,
    alignItems: "center", justifyContent: "center",
    marginTop: 4,
  },
  submitBtnDisabled: { opacity: 0.45 },
  submitBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", letterSpacing: 0.9, textTransform: "uppercase", textAlign: "center" },
  successContent: {
    padding: 32, alignItems: "center", gap: 16,
  },
  successIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: "#fffbf0", borderWidth: 2,
    alignItems: "center", justifyContent: "center", marginBottom: 4,
  },
  successHeadline: {
    fontSize: 20, fontFamily: "Inter_700Bold", color: "#1a1006",
    textAlign: "center", lineHeight: 28,
  },
  successSub: {
    fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50",
    textAlign: "center", lineHeight: 20,
  },
});
