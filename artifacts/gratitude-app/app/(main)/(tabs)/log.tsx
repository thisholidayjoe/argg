import { useApp, GratitudeEntry, MoodType } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import AIChat from "@/components/AIChat";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Platform,
  Dimensions,
  TouchableOpacity,
  Animated,
  PanResponder,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Polyline, Circle, Line, Text as SvgText } from "react-native-svg";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - 40;
const CHART_HEIGHT = 140;
const SWIPE_WIDTH = 120;

const CATEGORY_COLORS: Record<string, string> = {
  adventure: "#3b82f6",
  romance: "#ec4899",
  grit: "#ef4444",
  grace: "#22c55e",
};

const CATEGORY_LABELS: Record<string, string> = {
  adventure: "Adventure",
  romance: "Romance",
  grit: "Grit",
  grace: "Grace",
};

const MOOD_ICONS: Record<NonNullable<MoodType>, string> = {
  happy: "smile",
  neutral: "meh",
  sad: "frown",
};

const MOOD_COLORS: Record<NonNullable<MoodType>, string> = {
  happy: "#22c55e",
  neutral: "#f59e0b",
  sad: "#ef4444",
};

function SentimentChart({ entries }: { entries: GratitudeEntry[] }) {
  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => a.date.localeCompare(b.date));
  }, [entries]);

  const moodEntries = sortedEntries.filter((e) => e.mood !== null);

  if (moodEntries.length < 2) {
    return (
      <View style={styles.chartEmpty}>
        <Feather name="bar-chart-2" size={28} color="#b0a080" />
        <Text style={styles.chartEmptyText}>Log at least 2 moods to see your sentiment graph</Text>
      </View>
    );
  }

  const moodValue: Record<NonNullable<MoodType>, number> = { happy: 3, neutral: 2, sad: 1 };
  const PAD_LEFT = 28;
  const PAD_RIGHT = 16;
  const PAD_TOP = 16;
  const PAD_BOTTOM = 30;
  const plotW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const points = moodEntries.map((e, i) => {
    const x = PAD_LEFT + (i / (moodEntries.length - 1)) * plotW;
    const y = PAD_TOP + plotH - ((moodValue[e.mood!] - 1) / 2) * plotH;
    return { x, y, mood: e.mood!, date: e.date };
  });

  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  const yLabels = [
    { label: "Good", y: PAD_TOP },
    { label: "Okay", y: PAD_TOP + plotH / 2 },
    { label: "Hard", y: PAD_TOP + plotH },
  ];

  const firstLabel = moodEntries[0].date.slice(5);
  const lastLabel = moodEntries[moodEntries.length - 1].date.slice(5);
  const xLabels =
    firstLabel === lastLabel
      ? [{ label: firstLabel, x: PAD_LEFT + plotW / 2 }]
      : [
          { label: firstLabel, x: PAD_LEFT },
          { label: lastLabel, x: PAD_LEFT + plotW },
        ];

  return (
    <View>
      <Text style={styles.chartTitle}>Mood over time</Text>
      <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
        {yLabels.map(({ label, y }) => (
          <React.Fragment key={label}>
            <Line x1={PAD_LEFT - 4} y1={y} x2={PAD_LEFT + plotW} y2={y} stroke="#d4c8b0" strokeWidth={1} strokeDasharray="4 4" />
            <SvgText x={0} y={y + 4} fontSize={9} fill="#7a6a50" fontFamily="Inter_400Regular">{label}</SvgText>
          </React.Fragment>
        ))}
        {xLabels.map(({ label, x }, i) => (
          <SvgText key={i} x={x} y={CHART_HEIGHT - 4} fontSize={9} fill="#7a6a50" textAnchor={x === PAD_LEFT ? "start" : "end"} fontFamily="Inter_400Regular">{label}</SvgText>
        ))}
        <Polyline points={polyPoints} fill="none" stroke="#8B6914" strokeWidth={2.5} strokeLinejoin="round" />
        {points.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={5} fill={MOOD_COLORS[p.mood]} stroke="#faf7f2" strokeWidth={1.5} />
        ))}
      </Svg>
    </View>
  );
}

function EntryCardContent({ entry }: { entry: GratitudeEntry }) {
  const date = new Date(entry.date + "T12:00:00");
  const formatted = date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  return (
    <View style={styles.entryCard}>
      <View style={styles.entryHeader}>
        <View style={styles.entryMeta}>
          <View style={[styles.categoryDot, { backgroundColor: CATEGORY_COLORS[entry.category] }]} />
          <Text style={styles.categoryLabel}>{CATEGORY_LABELS[entry.category]}</Text>
        </View>
        <View style={styles.entryRight}>
          {entry.mood && (
            <View style={styles.moodChip}>
              <Feather name={MOOD_ICONS[entry.mood] as any} size={13} color={MOOD_COLORS[entry.mood]} />
            </View>
          )}
          <Text style={styles.entryDate}>{formatted}</Text>
        </View>
      </View>
      <View style={styles.entryFields}>
        <View style={styles.entryField}>
          <Text style={styles.entryFieldLabel}>Gratitude</Text>
          <Text style={styles.entryText}>{entry.text}</Text>
        </View>
        {!!entry.reason && (
          <View style={styles.entryField}>
            <Text style={styles.entryFieldLabel}>Reason</Text>
            <Text style={styles.entryText}>{entry.reason}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function SwipeableEntryCard({
  entry,
  onEdit,
  onDelete,
}: {
  entry: GratitudeEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const startX = useRef(0);

  const close = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
    isOpen.current = false;
  }, [translateX]);

  const open = useCallback(() => {
    Animated.spring(translateX, {
      toValue: -SWIPE_WIDTH,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
    isOpen.current = true;
  }, [translateX]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) => {
        const isHorizontal = Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5;
        return isHorizontal && Math.abs(gs.dx) > 8;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        startX.current = isOpen.current ? -SWIPE_WIDTH : 0;
        translateX.setOffset(startX.current);
        translateX.setValue(0);
      },
      onPanResponderMove: (_, gs) => {
        const clamped = Math.max(-SWIPE_WIDTH, Math.min(0, gs.dx));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gs) => {
        translateX.flattenOffset();
        const current = startX.current + gs.dx;
        if (gs.vx < -0.3 || current < -SWIPE_WIDTH / 2) {
          open();
        } else {
          close();
        }
      },
    })
  ).current;

  return (
    <View style={styles.swipeRow}>
      <View style={styles.actionPanel}>
        <TouchableOpacity
          style={styles.editAction}
          onPress={() => { close(); onEdit(); }}
          activeOpacity={0.85}
        >
          <Feather name="edit-2" size={18} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => { close(); onDelete(); }}
          activeOpacity={0.85}
        >
          <Feather name="trash-2" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      <Animated.View
        style={{ transform: [{ translateX }], flex: 1 }}
        {...panResponder.panHandlers}
      >
        <EntryCardContent entry={entry} />
      </Animated.View>
    </View>
  );
}

function DeleteModal({
  visible,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Feather name="trash-2" size={28} color="#ef4444" style={{ alignSelf: "center" }} />
          <Text style={styles.modalTitle}>Delete this entry?</Text>
          <Text style={styles.modalBody}>This will permanently remove the entry from your log. This action cannot be undone.</Text>
          <View style={styles.modalButtons}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.8}>
              <Text style={styles.cancelBtnText} numberOfLines={1}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteBtn} onPress={onConfirm} activeOpacity={0.8}>
              <Text style={styles.deleteBtnText} numberOfLines={1}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function LogScreen() {
  const insets = useSafeAreaInsets();
  const { entries, deleteEntry } = useApp();
  const { user } = useAuth();
  const sorted = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date)), [entries]);
  const [pendingDelete, setPendingDelete] = useState<GratitudeEntry | null>(null);

  const handleEdit = useCallback((entry: GratitudeEntry) => {
    router.push({
      pathname: "/(main)/entry",
      params: {
        category: entry.category,
        entryId: entry.id,
        initialText: entry.text,
        initialReason: entry.reason ?? "",
      },
    });
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (pendingDelete) {
      await deleteEntry(pendingDelete.id);
      setPendingDelete(null);
    }
  }, [pendingDelete, deleteEntry]);

  const ListHeader = () => (
    <View>
      {user && <AIChat userId={user.id} />}
      {false && (
        <View style={styles.chartCard}>
          <SentimentChart entries={entries} />
        </View>
      )}
      <Text style={styles.sectionTitle}>Your Gratitude Log</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 0) }]}>
      <View style={styles.header}>
        <Text style={styles.screenTitle}>Log</Text>
      </View>

      <FlatList
        data={sorted}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SwipeableEntryCard
            entry={item}
            onEdit={() => handleEdit(item)}
            onDelete={() => setPendingDelete(item)}
          />
        )}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="book-open" size={40} color="#d4c8b0" />
            <Text style={styles.emptyText}>Your gratitude log is empty.</Text>
            <Text style={styles.emptySubtext}>Start logging to build your history.</Text>
          </View>
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
        showsVerticalScrollIndicator={false}
      />

      <DeleteModal
        visible={!!pendingDelete}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDeleteConfirm}
      />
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
  screenTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#1a1006", letterSpacing: 1 },
  listContent: { padding: 20, gap: 14 },
  chartCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  chartTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#3a2e1a", marginBottom: 8 },
  chartEmpty: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 24,
  },
  chartEmptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
    textAlign: "center",
    maxWidth: 220,
  },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#1a1006", marginBottom: 6 },

  swipeRow: {
    position: "relative",
    borderRadius: 18,
    overflow: "hidden",
  },
  actionPanel: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: SWIPE_WIDTH,
    flexDirection: "row",
  },
  editAction: {
    flex: 1,
    backgroundColor: "#3b82f6",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteAction: {
    flex: 1,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },

  entryCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    gap: 8,
  },
  entryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  entryMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
  categoryDot: { width: 10, height: 10, borderRadius: 5 },
  categoryLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#3a2e1a" },
  entryRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  moodChip: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: "#f4efe6", alignItems: "center", justifyContent: "center",
  },
  entryDate: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  entryFields: { gap: 10 },
  entryField: { gap: 2 },
  entryFieldLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#b0a080", letterSpacing: 0.8, textTransform: "uppercase" },
  entryText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#3a2e1a", lineHeight: 20 },
  emptyState: { alignItems: "center", gap: 10, paddingVertical: 48 },
  emptyText: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: "#3a2e1a" },
  emptySubtext: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },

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
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#1a1006",
    textAlign: "center",
  },
  modalBody: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "#7a6a50",
    textAlign: "center",
    lineHeight: 20,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#f0ebe0",
    borderWidth: 1,
    borderColor: "#e8e0d0",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#3a2e1a",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  deleteBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#ef4444",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
});
