import { useApp, Quote } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  TextInput,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { quotes, addQuote, deleteQuote } = useApp();
  const [newText, setNewText] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [adding, setAdding] = useState(false);

  if (!user?.isAdmin) {
    return (
      <View style={styles.accessDenied}>
        <Feather name="lock" size={40} color="#d4c8b0" />
        <Text style={styles.deniedText}>Admin access only</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleAdd = async () => {
    if (!newText.trim()) return;
    setAdding(true);
    await addQuote(newText.trim(), newAuthor.trim());
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNewText("");
    setNewAuthor("");
    setAdding(false);
  };

  const handleDelete = (quote: Quote) => {
    Alert.alert(
      "Delete quote?",
      `"${quote.text.substring(0, 60)}..."`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteQuote(quote.id);
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          },
        },
      ]
    );
  };

  const ListHeader = () => (
    <View>
      <View style={styles.addCard}>
        <Text style={styles.addTitle}>Add New Quote</Text>
        <TextInput
          style={styles.input}
          placeholder="Quote text *"
          placeholderTextColor="#b0a080"
          value={newText}
          onChangeText={setNewText}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
        <TextInput
          style={[styles.input, { height: 48 }]}
          placeholder="Author (optional)"
          placeholderTextColor="#b0a080"
          value={newAuthor}
          onChangeText={setNewAuthor}
        />
        <TouchableOpacity
          style={[styles.addBtn, (!newText.trim() || adding) && styles.addBtnDisabled]}
          onPress={handleAdd}
          disabled={!newText.trim() || adding}
          activeOpacity={0.85}
        >
          {adding ? (
            <ActivityIndicator color="#faf7f2" size="small" />
          ) : (
            <>
              <Feather name="plus" size={18} color="#faf7f2" />
              <Text style={styles.addBtnText}>Add Quote</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>All Quotes ({quotes.length})</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Feather name="arrow-left" size={20} color="#1a1006" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Admin Panel</Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={quotes}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={ListHeader}
        renderItem={({ item }) => (
          <View style={styles.quoteCard}>
            <View style={styles.quoteContent}>
              <Text style={styles.quoteText}>"{item.text}"</Text>
              {item.author ? <Text style={styles.quoteAuthor}>— {item.author}</Text> : null}
            </View>
            <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="trash-2" size={18} color="#c0392b" />
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No quotes yet. Add some above.</Text>
          </View>
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#faf7f2" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e8e0d0",
  },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  screenTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#1a1006" },
  listContent: { padding: 20, gap: 12 },
  addCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    gap: 12,
  },
  addTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#1a1006" },
  input: {
    backgroundColor: "#faf7f2",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#d4c8b0",
    padding: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: "#1a1006",
    minHeight: 80,
  },
  addBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 12,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addBtnDisabled: { opacity: 0.5 },
  addBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#faf7f2" },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#1a1006", marginBottom: 4 },
  quoteCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  quoteContent: { flex: 1, gap: 4 },
  quoteText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#3a2e1a", fontStyle: "italic", lineHeight: 20 },
  quoteAuthor: { fontSize: 12, fontFamily: "Inter_500Medium", color: "#7a6a50" },
  deleteBtn: { padding: 4, marginTop: 2 },
  empty: { alignItems: "center", paddingVertical: 32 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  accessDenied: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#faf7f2" },
  deniedText: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: "#3a2e1a" },
  backBtn: { backgroundColor: "#8B6914", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 },
  backBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#faf7f2" },
});
