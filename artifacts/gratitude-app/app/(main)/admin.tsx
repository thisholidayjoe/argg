import { useApp, Quote } from "@/context/AppContext";
import { useAuth, User } from "@/context/AuthContext";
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
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

type Tab = "quotes" | "photos" | "users" | "rewards" | "orders";

type RewardItem = {
  id: string;
  name: string;
  description: string | null;
  coinCost: number;
  badgeId: string | null;
  shopifyProductId: string | null;
  shopifyVariantId: string | null;
  isActive: boolean;
  createdAt: string;
};

type OrderRow = {
  id: string;
  userId: string;
  username: string;
  email: string;
  itemName: string;
  coinsSpent: number;
  status: string;
  shippingFirstName: string;
  shippingLastName: string;
  shippingAddress1: string;
  shippingAddress2: string | null;
  shippingCity: string;
  shippingState: string;
  shippingZip: string;
  requestedAt: string;
  fulfilledAt: string | null;
};

const BUILTIN_PHOTOS = [
  { id: "builtin_1", source: require("@/assets/images/daily_bg_1.png"), label: "Built-in 1" },
  { id: "builtin_2", source: require("@/assets/images/daily_bg_2.png"), label: "Built-in 2" },
  { id: "builtin_3", source: require("@/assets/images/daily_bg_3.png"), label: "Built-in 3" },
  { id: "builtin_4", source: require("@/assets/images/daily_bg_4.png"), label: "Built-in 4" },
];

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
  const [disabledBuiltins, setDisabledBuiltins] = useState<string[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [allUsers, setAllUsers] = useState<(User & { password?: string })[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [rewardItems, setRewardItems] = useState<RewardItem[]>([]);
  const [loadingRewards, setLoadingRewards] = useState(false);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [newReward, setNewReward] = useState({ name: "", description: "", coinCost: "", badgeId: "", shopifyProductId: "", shopifyVariantId: "" });
  const [addingReward, setAddingReward] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(`${getApiBase()}/auth/users`);
      if (res.ok) {
        const data = await res.json();
        setAllUsers(data.users ?? []);
      } else {
        setAllUsers([]);
      }
    } catch {
      setAllUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const fetchPhotos = useCallback(async () => {
    setLoadingPhotos(true);
    try {
      const res = await fetch(`${getApiBase()}/photos`);
      if (res.ok) {
        const data = await res.json();
        setPhotos(data.uploaded ?? []);
        setDisabledBuiltins(data.disabledBuiltins ?? []);
      }
    } catch {
    } finally {
      setLoadingPhotos(false);
    }
  }, []);

  const handleDeleteBuiltin = (photo: typeof BUILTIN_PHOTOS[number]) => {
    Alert.alert(
      "Remove background?",
      `"${photo.label}" will be removed from the daily rotation.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await fetch(`${getApiBase()}/photos/builtin/${photo.id}`, { method: "DELETE" });
              setDisabledBuiltins((prev) => [...prev, photo.id]);
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } catch {
              Alert.alert("Error", "Failed to remove background.");
            }
          },
        },
      ]
    );
  };

  const fetchRewardItems = useCallback(async () => {
    setLoadingRewards(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/reward-items`);
      if (res.ok) { const d = await res.json(); setRewardItems(d.items ?? []); }
    } catch {} finally { setLoadingRewards(false); }
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/transactions`);
      if (res.ok) { const d = await res.json(); setOrders(d.transactions ?? []); }
    } catch {} finally { setLoadingOrders(false); }
  }, []);

  const handleAddReward = async () => {
    const cost = parseInt(newReward.coinCost, 10);
    if (!newReward.name.trim() || isNaN(cost) || cost < 0) return;
    setAddingReward(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/reward-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newReward.name.trim(),
          description: newReward.description.trim() || null,
          coinCost: cost,
          badgeId: newReward.badgeId.trim() || null,
          shopifyProductId: newReward.shopifyProductId.trim() || null,
          shopifyVariantId: newReward.shopifyVariantId.trim() || null,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        setRewardItems((prev) => [d.item, ...prev]);
        setNewReward({ name: "", description: "", coinCost: "", badgeId: "", shopifyProductId: "", shopifyVariantId: "" });
      }
    } catch {} finally { setAddingReward(false); }
  };

  const handleDeactivateReward = (item: RewardItem) => {
    Alert.alert(
      "Deactivate reward?",
      `"${item.name}" will no longer be visible to users.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Deactivate", style: "destructive", onPress: async () => {
          await fetch(`${getApiBase()}/admin/reward-items/${item.id}`, { method: "DELETE" });
          setRewardItems((prev) => prev.map((r) => r.id === item.id ? { ...r, isActive: false } : r));
        }},
      ]
    );
  };

  const handleFulfillOrder = async (order: OrderRow) => {
    const res = await fetch(`${getApiBase()}/admin/transactions/${order.id}/fulfill`, { method: "PATCH" });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => o.id === order.id ? { ...o, status: "fulfilled", fulfilledAt: new Date().toISOString() } : o));
    }
  };

  useEffect(() => {
    if (user?.isAdmin) {
      fetchPhotos();
      fetchUsers();
      fetchRewardItems();
      fetchOrders();
    }
  }, [user, fetchPhotos, fetchUsers, fetchRewardItems, fetchOrders]);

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

      {(() => {
        const activeBuiltins = BUILTIN_PHOTOS.filter((p) => !disabledBuiltins.includes(p.id));
        return (
          <>
            <Text style={styles.sectionTitle}>Built-in Backgrounds ({activeBuiltins.length})</Text>
            {activeBuiltins.length === 0 ? (
              <View style={[styles.empty, { marginBottom: 20 }]}>
                <Feather name="image" size={28} color="#d4c8b0" />
                <Text style={styles.emptyText}>All built-in backgrounds removed.</Text>
              </View>
            ) : (
              <View style={[styles.photoGrid, { marginBottom: 20 }]}>
                {activeBuiltins.map((photo) => (
                  <View key={photo.id} style={styles.photoItem}>
                    <Image
                      source={photo.source}
                      style={styles.photoThumb}
                      contentFit="cover"
                    />
                    <View style={styles.photoOverlay}>
                      <View style={[styles.photoBadge, styles.photoBadgeBuiltin]}>
                        <Text style={styles.photoBadgeText}>{photo.label}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.photoDeleteBtn}
                        onPress={() => handleDeleteBuiltin(photo)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Feather name="trash-2" size={14} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        );
      })()}

      <Text style={styles.sectionTitle}>Uploaded Photos ({photos.length})</Text>

      {loadingPhotos ? (
        <ActivityIndicator color="#8B6914" style={{ marginTop: 32 }} />
      ) : photos.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="image" size={32} color="#d4c8b0" />
          <Text style={styles.emptyText}>No photos uploaded yet.</Text>
          <Text style={styles.emptySubText}>The app will use the built-in backgrounds until you add some.</Text>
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
                  <Text style={styles.photoBadgeText}>Upload {i + 1}</Text>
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

  const UsersTab = () => {
    const ssoProviderLabel = (email: string) => {
      if (email.startsWith("sso_google_")) return "Google";
      if (email.startsWith("sso_apple_")) return "Apple";
      return null;
    };

    const formatDate = (iso: string) => {
      try {
        return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      } catch {
        return iso;
      }
    };

    return (
      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loadingUsers} onRefresh={fetchUsers} tintColor="#8B6914" />}
      >
        <View style={styles.usersSummaryCard}>
          <Feather name="users" size={22} color="#8B6914" />
          <View style={{ flex: 1 }}>
            <Text style={styles.addTitle}>Registered Users</Text>
            <Text style={styles.uploadNote}>{allUsers.length} account{allUsers.length !== 1 ? "s" : ""} total · pull to refresh</Text>
          </View>
        </View>

        {loadingUsers ? (
          <ActivityIndicator color="#8B6914" style={{ marginTop: 32 }} />
        ) : allUsers.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="users" size={32} color="#d4c8b0" />
            <Text style={styles.emptyText}>No registered users yet.</Text>
          </View>
        ) : (
          allUsers
            .slice()
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .map((u) => {
              const ssoProvider = ssoProviderLabel(u.email);
              return (
                <View key={u.id} style={styles.userCard}>
                  <View style={styles.userCardTop}>
                    <View style={styles.userAvatar}>
                      <Text style={styles.userAvatarText}>{u.username.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={styles.userNameRow}>
                        <Text style={styles.userUsername}>@{u.username}</Text>
                        {u.isAdmin && (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>Admin</Text>
                          </View>
                        )}
                        {ssoProvider && (
                          <View style={[styles.badge, styles.badgeSSO]}>
                            <Text style={[styles.badgeText, styles.badgeSSOText]}>{ssoProvider}</Text>
                          </View>
                        )}
                      </View>
                      {!ssoProvider && (
                        <Text style={styles.userEmail} numberOfLines={1}>{u.email}</Text>
                      )}
                    </View>
                    <View style={[styles.verifiedDot, { backgroundColor: u.emailVerified ? "#27ae60" : "#e74c3c" }]} />
                  </View>
                  <View style={styles.userCardMeta}>
                    <Text style={styles.userMetaText}>Joined {formatDate(u.createdAt)}</Text>
                    <Text style={styles.userMetaText}>{u.emailVerified ? "Verified" : "Unverified"}</Text>
                  </View>
                </View>
              );
            })
        )}
      </ScrollView>
    );
  };

  const BADGE_OPTIONS = [
    { id: "", label: "None" },
    { id: "first_log", label: "First Gratitude" },
    { id: "streak_3", label: "3-Day Streak" },
    { id: "streak_10", label: "10-Day Streak" },
    { id: "streak_30", label: "30-Day Streak" },
    { id: "streak_100", label: "100-Day Streak" },
    { id: "logs_30", label: "30 Logs" },
    { id: "logs_100", label: "100 Logs" },
  ];

  const RewardsTab = () => (
    <ScrollView
      contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.addCard}>
        <Text style={styles.addTitle}>Add Reward Item</Text>
        <TextInput style={[styles.input, { height: 48 }]} value={newReward.name} onChangeText={(v) => setNewReward((p) => ({ ...p, name: v }))} placeholder="Item name *" placeholderTextColor="#b0a080" />
        <TextInput style={styles.input} value={newReward.description} onChangeText={(v) => setNewReward((p) => ({ ...p, description: v }))} placeholder="Description" placeholderTextColor="#b0a080" multiline numberOfLines={2} />
        <TextInput style={[styles.input, { height: 48 }]} value={newReward.coinCost} onChangeText={(v) => setNewReward((p) => ({ ...p, coinCost: v }))} placeholder="Coin cost *" placeholderTextColor="#b0a080" keyboardType="number-pad" />
        <Text style={styles.fieldLabel}>Associated Badge</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          {BADGE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.id}
              style={[styles.badgeChip, newReward.badgeId === opt.id && styles.badgeChipActive]}
              onPress={() => setNewReward((p) => ({ ...p, badgeId: opt.id }))}
              activeOpacity={0.75}
            >
              <Text style={[styles.badgeChipText, newReward.badgeId === opt.id && styles.badgeChipTextActive]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={styles.shopifySection}>
          <Text style={styles.fieldLabel}>Shopify (Future Integration)</Text>
          <TextInput style={[styles.input, { height: 48, marginTop: 4 }]} value={newReward.shopifyProductId} onChangeText={(v) => setNewReward((p) => ({ ...p, shopifyProductId: v }))} placeholder="Shopify Product ID" placeholderTextColor="#b0a080" />
          <TextInput style={[styles.input, { height: 48 }]} value={newReward.shopifyVariantId} onChangeText={(v) => setNewReward((p) => ({ ...p, shopifyVariantId: v }))} placeholder="Shopify Variant ID" placeholderTextColor="#b0a080" />
        </View>
        <TouchableOpacity
          style={[styles.addBtn, (!newReward.name.trim() || !newReward.coinCost.trim() || addingReward) && styles.addBtnDisabled]}
          onPress={handleAddReward}
          disabled={!newReward.name.trim() || !newReward.coinCost.trim() || addingReward}
          activeOpacity={0.85}
        >
          {addingReward ? <ActivityIndicator color="#faf7f2" size="small" /> : (
            <><Feather name="plus" size={18} color="#faf7f2" /><Text style={styles.addBtnText} numberOfLines={1}>Add Item</Text></>
          )}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>All Reward Items ({rewardItems.length})</Text>
      {loadingRewards ? <ActivityIndicator color="#8B6914" style={{ marginTop: 32 }} /> : rewardItems.length === 0 ? (
        <View style={styles.empty}><Text style={styles.emptyText}>No reward items yet.</Text></View>
      ) : rewardItems.map((item) => (
        <View key={item.id} style={[styles.rewardItemCard, !item.isActive && { opacity: 0.5 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.rewardItemName}>{item.name}</Text>
              <View style={[styles.coinChip, { backgroundColor: "#f0c060" }]}>
                <Text style={styles.coinChipText}>{item.coinCost} coins</Text>
              </View>
              {!item.isActive && <View style={styles.inactiveBadge}><Text style={styles.inactiveBadgeText}>Inactive</Text></View>}
            </View>
            {item.description && <Text style={styles.rewardItemDesc} numberOfLines={2}>{item.description}</Text>}
            <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
              {item.badgeId && <Text style={styles.rewardItemMeta}>Badge: {item.badgeId}</Text>}
              {item.shopifyProductId && <Text style={styles.rewardItemMeta}>Shopify: {item.shopifyProductId}</Text>}
            </View>
          </View>
          {item.isActive && (
            <TouchableOpacity onPress={() => handleDeactivateReward(item)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Feather name="slash" size={18} color="#c0392b" />
            </TouchableOpacity>
          )}
        </View>
      ))}
    </ScrollView>
  );

  const OrdersTab = () => {
    const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return (
      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 20) }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loadingOrders} onRefresh={fetchOrders} tintColor="#8B6914" />}
      >
        <View style={styles.usersSummaryCard}>
          <Feather name="shopping-bag" size={22} color="#8B6914" />
          <View style={{ flex: 1 }}>
            <Text style={styles.addTitle}>Coin Redemptions</Text>
            <Text style={styles.uploadNote}>{orders.length} order{orders.length !== 1 ? "s" : ""} total · pull to refresh</Text>
          </View>
        </View>
        {loadingOrders ? <ActivityIndicator color="#8B6914" style={{ marginTop: 32 }} /> : orders.length === 0 ? (
          <View style={styles.empty}><Feather name="inbox" size={32} color="#d4c8b0" /><Text style={styles.emptyText}>No orders yet.</Text></View>
        ) : orders.map((order) => (
          <View key={order.id} style={styles.orderCard}>
            <View style={styles.orderHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.orderItem}>{order.itemName}</Text>
                <Text style={styles.orderUser}>@{order.username}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <View style={[styles.statusBadge, order.status === "fulfilled" ? styles.statusFulfilled : styles.statusPending]}>
                  <Text style={[styles.statusText, order.status === "fulfilled" ? { color: "#15803d" } : { color: "#92400e" }]}>
                    {order.status === "fulfilled" ? "Fulfilled" : "Pending"}
                  </Text>
                </View>
                <Text style={styles.orderMeta}>{order.coinsSpent} coins</Text>
              </View>
            </View>
            <View style={styles.orderDivider} />
            <Text style={styles.orderAddress}>
              {order.shippingFirstName} {order.shippingLastName}{"\n"}
              {order.shippingAddress1}{order.shippingAddress2 ? `, ${order.shippingAddress2}` : ""}{"\n"}
              {order.shippingCity}, {order.shippingState} {order.shippingZip}
            </Text>
            <View style={styles.orderFooter}>
              <Text style={styles.orderDate}>Requested: {fmt(order.requestedAt)}</Text>
              {order.fulfilledAt && <Text style={styles.orderDate}>Fulfilled: {fmt(order.fulfilledAt)}</Text>}
              {order.status === "pending" && (
                <TouchableOpacity style={styles.fulfillBtn} onPress={() => handleFulfillOrder(order)} activeOpacity={0.8}>
                  <Text style={styles.fulfillBtnText} numberOfLines={1}>Mark Fulfilled</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 40 : 0) }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Feather name="arrow-left" size={20} color="#1a1006" />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Admin Panel</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBarScroll} contentContainerStyle={styles.tabBar}>
        {([
          { key: "photos", icon: "image", label: "Photos" },
          { key: "quotes", icon: "message-square", label: "Quotes" },
          { key: "users", icon: "users", label: "Users" },
          { key: "rewards", icon: "gift", label: "Rewards" },
          { key: "orders", icon: "shopping-bag", label: "Orders" },
        ] as { key: Tab; icon: string; label: string }[]).map(({ key, icon, label }) => (
          <TouchableOpacity
            key={key}
            style={[styles.tabBtn, activeTab === key && styles.tabBtnActive]}
            onPress={() => setActiveTab(key)}
          >
            <Feather name={icon as any} size={15} color={activeTab === key ? "#8B6914" : "#7a6a50"} />
            <Text style={[styles.tabBtnText, activeTab === key && styles.tabBtnTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {activeTab === "quotes" ? <QuotesTab /> :
       activeTab === "users" ? <UsersTab /> :
       activeTab === "rewards" ? <RewardsTab /> :
       activeTab === "orders" ? <OrdersTab /> :
       <PhotosTab />}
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
  tabBarScroll: {
    flexGrow: 0,
    borderBottomWidth: 1,
    borderBottomColor: "#e8e0d0",
    backgroundColor: "#fff",
    maxHeight: 50,
  },
  tabBar: {
    flexDirection: "row",
  },
  tabBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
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
  photoBadgeBuiltin: { backgroundColor: "rgba(139,105,20,0.85)" },
  photoDeleteBtn: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(192,57,43,0.85)",
    borderRadius: 8,
    padding: 6,
  },
  usersSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 18,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  userCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
    gap: 10,
  },
  userCardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  userAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#f4efe6",
    borderWidth: 1,
    borderColor: "#d4c8b0",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  userAvatarText: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#8B6914" },
  userNameRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  userUsername: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#1a1006" },
  userEmail: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  verifiedDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  badge: {
    backgroundColor: "#8B6914",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 10, fontFamily: "Inter_700Bold", color: "#fff", textTransform: "uppercase", letterSpacing: 0.5 },
  badgeSSO: { backgroundColor: "#1a1006" },
  badgeSSOText: { color: "#faf7f2" },
  userCardMeta: { flexDirection: "row", justifyContent: "space-between" },
  userMetaText: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#b0a080" },
  accessDenied: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#faf7f2" },
  deniedText: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: "#3a2e1a" },
  backBtn: { backgroundColor: "#8B6914", borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 },
  backBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.8, textTransform: "uppercase", textAlign: "center" },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#7a6a50", letterSpacing: 0.3 },
  badgeChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: "#d4c8b0", backgroundColor: "#f4efe6",
  },
  badgeChipActive: { borderColor: "#8B6914", backgroundColor: "#f4e8c0" },
  badgeChipText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#7a6a50" },
  badgeChipTextActive: { color: "#8B6914" },
  shopifySection: {
    backgroundColor: "#f4efe6", borderRadius: 12, padding: 14, gap: 8,
    borderWidth: 1, borderColor: "#e8e0d0",
  },
  rewardItemCard: {
    backgroundColor: "#ffffff", borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: "#e8e0d0",
    flexDirection: "row", alignItems: "flex-start", gap: 12,
  },
  rewardItemName: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#1a1006" },
  rewardItemDesc: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#7a6a50", lineHeight: 18 },
  rewardItemMeta: { fontSize: 11, fontFamily: "Inter_500Medium", color: "#b0a080" },
  coinChip: {
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
  },
  coinChipText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#7a4a00" },
  inactiveBadge: {
    backgroundColor: "#f0f0f0", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
  },
  inactiveBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#999" },
  orderCard: {
    backgroundColor: "#ffffff", borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: "#e8e0d0", gap: 10,
  },
  orderHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  orderItem: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#1a1006" },
  orderUser: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#7a6a50" },
  orderDivider: { height: 1, backgroundColor: "#f0ebe0" },
  orderAddress: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#3a2e1a", lineHeight: 20 },
  orderFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  orderDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#b0a080" },
  statusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusPending: { backgroundColor: "#fffbeb", borderColor: "#fcd34d" },
  statusFulfilled: { backgroundColor: "#f0fdf4", borderColor: "#86efac" },
  statusText: { fontSize: 11, fontFamily: "Inter_700Bold", letterSpacing: 0.3, textTransform: "uppercase" },
  fulfillBtn: {
    backgroundColor: "#8B6914", borderRadius: 10,
    paddingVertical: 7, paddingHorizontal: 14,
  },
  fulfillBtnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#faf7f2", letterSpacing: 0.6, textTransform: "uppercase", textAlign: "center" },
  orderMeta: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#8B6914" },
});
