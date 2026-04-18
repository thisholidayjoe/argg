import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useTheme } from "@/context/ThemeContext";
import { getApiBase } from "@/lib/api";

const SUGGESTED_PROMPTS = [
  "Recap last month for me",
  "What category do I log most?",
  "How has my mood trended?",
  "What are my most common themes?",
  "Summarize my last 90 days",
];

const DAILY_LIMIT = 10;

interface Message {
  role: "user" | "assistant";
  text: string;
  crisis?: boolean;
}

interface AIChatProps {
  userId: string;
}

export default function AIChat({ userId }: AIChatProps) {
  const { skin } = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [queriesUsed, setQueriesUsed] = useState(0);
  const [consentGiven, setConsentGiven] = useState<boolean | null>(null);
  const [showConsent, setShowConsent] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const base = getApiBase();

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch(`${base}/ai/status/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setConsentGiven(data.consent);
        setQueriesUsed(data.queriesUsedToday);
        setLimitReached(data.queriesUsedToday >= DAILY_LIMIT);
      }
    } catch {
    } finally {
      setStatusLoaded(true);
    }
  }, [userId, base]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages]);

  const grantConsent = async () => {
    try {
      await fetch(`${base}/ai/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      setConsentGiven(true);
      setShowConsent(false);
    } catch {
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading || limitReached) return;

    if (!consentGiven) {
      setShowConsent(true);
      return;
    }

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${base}/ai/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, message: trimmed }),
      });

      if (res.status === 429) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.message ?? `You've used all ${DAILY_LIMIT} questions for today. Come back tomorrow.` },
        ]);
        setLimitReached(true);
        return;
      }

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: "Something went wrong. Please try again." },
        ]);
        return;
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply, crisis: data.crisisDetected },
      ]);
      if (data.queriesUsedToday !== undefined) {
        setQueriesUsed(data.queriesUsedToday);
        setLimitReached(data.queriesUsedToday >= DAILY_LIMIT);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Unable to reach the server. Please check your connection." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!statusLoaded) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator color="#8B6914" />
      </View>
    );
  }

  return (
    <>
      <ConsentModal
        visible={showConsent}
        onAccept={grantConsent}
        onDecline={() => setShowConsent(false)}
        skinBtnBg={skin.btnBg}
        skinBtnText={skin.btnText}
      />

      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Feather name="cpu" size={15} color="#8B6914" />
            <Text style={styles.headerTitle}>Log Analyst</Text>
          </View>
          <Text style={styles.headerSub}>AI-powered · your log only</Text>
        </View>

        {messages.length === 0 && (
          <View style={styles.suggestedWrap}>
            <Text style={styles.suggestedLabel}>Try asking:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestedRow}>
              {SUGGESTED_PROMPTS.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.chip, limitReached && styles.chipDisabled]}
                  onPress={() => sendMessage(p)}
                  disabled={limitReached || loading}
                  activeOpacity={0.75}
                >
                  <Text style={styles.chipText}>{p}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {messages.length > 0 && (
          <ScrollView
            ref={scrollRef}
            style={styles.messages}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((m, i) => (
              <View key={i} style={[styles.bubble, m.role === "user" ? styles.userBubble : styles.aiBubble]}>
                {m.crisis && (
                  <View style={styles.crisisRow}>
                    <Feather name="alert-triangle" size={13} color="#ef4444" />
                    <Text style={styles.crisisLabel}>Support resource</Text>
                  </View>
                )}
                <Text style={[styles.bubbleText, m.role === "user" ? styles.userText : styles.aiText]}>
                  {m.text}
                </Text>
              </View>
            ))}
            {loading && (
              <View style={[styles.bubble, styles.aiBubble]}>
                <ActivityIndicator size="small" color="#8B6914" />
              </View>
            )}
          </ScrollView>
        )}

        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              placeholder={limitReached ? "Daily limit reached — come back tomorrow" : "Ask about your log..."}
              placeholderTextColor="#b0a080"
              value={input}
              onChangeText={setInput}
              editable={!loading && !limitReached}
              returnKeyType="send"
              onSubmitEditing={() => sendMessage(input)}
              multiline={false}
            />
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: skin.btnBg }, (loading || limitReached || !input.trim()) && styles.sendBtnDisabled]}
              onPress={() => sendMessage(input)}
              disabled={loading || limitReached || !input.trim()}
              activeOpacity={0.8}
            >
              <Feather name="send" size={16} color={skin.btnText} />
            </TouchableOpacity>
          </View>
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              {limitReached
                ? `${DAILY_LIMIT}/${DAILY_LIMIT} questions used today`
                : `${queriesUsed}/${DAILY_LIMIT} questions today · Powered by AI`}
            </Text>
          </View>
        </KeyboardAvoidingView>
      </View>
    </>
  );
}

function ConsentModal({
  visible,
  onAccept,
  onDecline,
  skinBtnBg,
  skinBtnText,
}: {
  visible: boolean;
  onAccept: () => void;
  onDecline: () => void;
  skinBtnBg: string;
  skinBtnText: string;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onDecline}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Feather name="cpu" size={28} color="#8B6914" style={{ alignSelf: "center" }} />
          <Text style={styles.modalTitle}>Before you use Log Analyst</Text>
          <Text style={styles.modalBody}>
            This feature sends your gratitude entries to OpenAI's API to generate a response. Your entries are used only to answer your question — OpenAI does not use API data to train its models.
            {"\n\n"}
            Log Analyst only reports what you have logged. It does not offer advice, therapy, or psychological analysis. It is not a substitute for professional support.
            {"\n\n"}
            You can ask up to {DAILY_LIMIT} questions per day. Sessions do not persist between visits.
          </Text>
          <View style={styles.modalButtons}>
            <TouchableOpacity style={styles.declineBtn} onPress={onDecline} activeOpacity={0.8}>
              <Text style={styles.declineBtnText}>Not now</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.acceptBtn, { backgroundColor: skinBtnBg }]} onPress={onAccept} activeOpacity={0.8}>
              <Text style={[styles.acceptBtnText, { color: skinBtnText }]}>I understand</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  loadingBox: {
    paddingVertical: 24,
    alignItems: "center",
  },
  container: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    overflow: "hidden",
    marginBottom: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0ebe0",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  headerTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#3a2e1a",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  headerSub: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#b0a080",
  },
  suggestedWrap: {
    paddingTop: 14,
    paddingBottom: 4,
    gap: 8,
  },
  suggestedLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#b0a080",
    paddingHorizontal: 16,
    letterSpacing: 0.4,
  },
  suggestedRow: {
    paddingHorizontal: 14,
    gap: 8,
    paddingBottom: 8,
    flexDirection: "row",
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#f4efe6",
    borderWidth: 1,
    borderColor: "#d4c8b0",
  },
  chipDisabled: {
    opacity: 0.4,
  },
  chipText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#3a2e1a",
  },
  messages: {
    maxHeight: 260,
  },
  messagesContent: {
    padding: 14,
    gap: 10,
  },
  bubble: {
    maxWidth: "85%",
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#8B6914",
  },
  aiBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#f4efe6",
  },
  bubbleText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  userText: {
    color: "#ffffff",
  },
  aiText: {
    color: "#3a2e1a",
  },
  crisisRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  crisisLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#ef4444",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: "#f0ebe0",
  },
  textInput: {
    flex: 1,
    height: 42,
    backgroundColor: "#f4efe6",
    borderRadius: 21,
    paddingHorizontal: 16,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#1a1006",
    borderWidth: 1,
    borderColor: "#d4c8b0",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  footer: {
    alignItems: "center",
    paddingBottom: 12,
    paddingTop: 2,
  },
  footerText: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: "#b0a080",
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  modalCard: {
    backgroundColor: "#faf7f2",
    borderRadius: 24,
    padding: 28,
    width: "100%",
    gap: 14,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  modalBody: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#5a4a30",
    lineHeight: 20,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  declineBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#f0ebe0",
    borderWidth: 1,
    borderColor: "#e8e0d0",
    alignItems: "center",
  },
  declineBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#3a2e1a",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  acceptBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  acceptBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
