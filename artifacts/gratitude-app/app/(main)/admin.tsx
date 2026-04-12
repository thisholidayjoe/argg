import { useApp, Quote } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState, useEffect, useCallback } from "react";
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
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

type Tab = "quotes" | "photos";

type Photo = {
  id: string;
  objectPath: string;
  uploadedAt: string;
  label?: string;
};

function getApiBase() {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) return "";
  return `https://${domain}/api`;
}

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { quotes, addQuote, deleteQuote } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>("photos");

  const [newText, setNewText] = useState("");
  const [newAuthor, setNewAuthor] = useState("");
  const [adding, setAdding] = useState(false);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchPhotos = useCallback(async () => {
    setLoadingPhotos(true);
    try {
      const res = await fetch(`${getApiBase()}/photos`);
      if (res.ok) setPhotos(await res.json());
    } catch {
    } finally {
      setLoadingPhotos(false);
    }
  }, []);

  useEffect(() => {
    if (user?.isAdmin) fetchPhotos();
  }, [user, fetchPhotos]);

  if (!user?.isAdmin) {
    return (
      <View style={styles.accessDenied}>
        <Feather name="lock" size={40} color="#d4c8b0" />
        <Text style={styles.deniedText}>Admin access only</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText} numberOfLines={1}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleAddQuote = async () => {
    if (!newText.trim()) return;
    setAdding(true);
    await addQuote(newText.trim(), newAuthor.trim());
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNewText("");
    setNewAuthor("");
    setAdding(false);
  };

  const handleDeleteQuote = (quote: Quote) => {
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

  const handleUploadPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photo library to upload background images.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [9, 16],
      quality: 0.85,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setUploading(true);

    try {
      const urlRes = await fetch(`${getApiBase()}/photos/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!urlRes.ok) throw new Error("Failed to get upload URL");
      const { uploadURL, objectPath } = await urlRes.json();

      const imageResponse = await fetch(asset.uri);
      const blob = await imageResponse.blob();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        headers: { "Content-Type": asset.mimeType || "image/jpeg" },
        body: blob,
      });
      if (!uploadRes.ok) throw new Error("Upload failed");

      const saveRes = await fetch(`${getApiBase()}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectPath }),
      });
      if (!saveRes.ok) throw new Error("Failed to save photo");

      const saved: Photo = await saveRes.json();
      setPhotos((prev) => [...prev, saved]);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert("Upload failed", err.message || "Something went wrong. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = (photo: Photo) => {
    Alert.alert(
      "Remove photo?",
      "This background photo will be removed from the rotation.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await fetch(`${getApiBase()}/photos/${photo.id}`, { method: "DELETE" });
              setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } catch {
              Alert.alert("Error", "Failed to delete photo.");
            }
          },
        },
      ]
    );
  };

  const QuotesTab = () => (
    <FlatList
      data={quotes}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={() => (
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
              onPress={handleAddQuote}
              disabled={!newText.trim() || adding}
              activeOpacity={0.85}
            >
              {adding ? (
                <ActivityIndicator color="#faf7f2" size="small" />
              ) : (
                <>
                  <Feather name="plus" size={18} color="#faf7f2" />
                  <Text style={styles.addBtnText} numberOfLines={1}>Add Quote</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
          <Text style={styles.sectionTitle}>All Quotes ({quotes.length})</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <View style={styles.quoteCard}>
          <View style={styles.quoteContent}>
            <Text style={styles.quoteText}>"{item.text}"</Text>
            {item.author ? <Text style={styles.quoteAuthor}>— {item.author}</Text> : null}
          </View>
          <TouchableOpacity onPress={() => handleDeleteQuote(item)} style={styles.deleteBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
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
  );

  const PhotosTab = () => (
    <ScrollView
      contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.uploadCard}>
        <View style={styles.uploadCardTop}>
          <View>
            <Text style={styles.addTitle}>Background Photos</Text>
            <Text style={styles.uploadNote}>
              Photos rotate daily as the app background. Upload as many as you like — portrait orientation works best.
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.uploadBtn, uploading && styles.addBtnDisabled]}
          onPress={handleUploadPhoto}
          disabled={uploading}
          activeOpacity={0.85}
        >
          {uploading ? (
            <>
              <ActivityIndicator color="#faf7f2" size="small" />
              <Text style={styles.addBtnText} numberOfLines={1}>Uploading...</Text>
            </>
          ) : (
            <>
              <Feather name="upload" size={18} color="#faf7f2" />
              <Text style={styles.addBtnText} numberOfLines={1}>Upload Photo</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>
        Uploaded Photos ({photos.length})
      </Text>

      {loadingPhotos ? (
        <ActivityIndicator color="#8B6914" style={{ marginTop: 32 }} />
      ) : photos.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="image" size={32} color="#d4c8b0" />
          <Text style={styles.emptyText}>No photos uploaded yet.</Text>
          <Text style={styles.emptySubText}>The app will use the default built-in backgrounds until you add some.</Text>
        </View>
      ) : (
        <View style={styles.photoGrid}>
          {photos.map((photo, i) => (
            <View key={photo.id} style={styles.photoItem}>
              <Image
                source={{ uri: `${getApiBase()}/photos/${photo.id}/serve` }}
                style={styles.photoThumb}
                contentFit="cover"
                transition={200}
              />
              <View style={styles.photoOverlay}>
                <View style={styles.photoBadge}>
                  <Text style={styles.photoBadgeText}>Day {i + 1}</Text>
                </View>
                <TouchableOpacity
                  style={styles.photoDeleteBtn}
                  onPress={() => handleDeletePhoto(photo)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Feather name="trash-2" size={14} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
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

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === "photos" && styles.tabBtnActive]}
          onPress={() => setActiveTab("photos")}
        >
          <Feather name="image" size={15} color={activeTab === "photos" ? "#8B6914" : "#7a6a50"} />
          <Text style={[styles.tabBtnText, activeTab === "photos" && styles.tabBtnTextActive]}>Photos</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === "quotes" && styles.tabBtnActive]}
          onPress={() => setActiveTab("quotes")}
        >
          <Feather name="message-square" size={15} color={activeTab === "quotes" ? "#8B6914" : "#7a6a50"} />
          <Text style={[styles.tabBtnText, activeTab === "quotes" && styles.tabBtnTextActive]}>Quotes</Text>
        </TouchableOpacity>
      </View>

      {activeTab === "quotes" ? <QuotesTab /> : <PhotosTab />}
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
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e8e0d0",
    backgroundColor: "#fff",
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabBtnActive: { borderBottomColor: "#8B6914" },
  tabBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#7a6a50" },
  tabBtnTextActive: { color: "#8B6914" },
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
  uploadCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    gap: 14,
  },
  uploadCardTop: { gap: 6 },
  uploadNote: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 19 },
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
  uploadBtn: {
    backgroundColor: "#8B6914",
    borderRadius: 12,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addBtnDisabled: { opacity: 0.5 },
  addBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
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
  empty: { alignItems: "center", paddingVertical: 32, gap: 10 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  emptySubText: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#b0a080", textAlign: "center", lineHeight: 18 },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  photoItem: {
    width: "47%",
    aspectRatio: 9 / 16,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#e8e0d0",
  },
  photoThumb: { width: "100%", height: "100%" },
  photoOverlay: {
    position: "absolute",
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: "space-between",
    padding: 8,
  },
  photoBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  photoBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#fff" },
  photoDeleteBtn: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(192,57,43,0.85)",
    borderRadius: 8,
    padding: 6,
  },
  accessDenied: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#faf7f2" },
  deniedText: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: "#3a2e1a" },
  backBtn: { backgroundColor: "#8B6914", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 },
  backBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
});
