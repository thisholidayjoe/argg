import { useAuth } from "@/context/AuthContext";
import { useTheme, SKINS, SkinName } from "@/context/ThemeContext";
import { WelcomeTutorial } from "@/components/WelcomeTutorial";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { skin, setSkin } = useTheme();
  const [showTutorial, setShowTutorial] = useState(false);

  return (
    <>
    <WelcomeTutorial visible={showTutorial} onDone={() => setShowTutorial(false)} />
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + (Platform.OS === "web" ? 40 : 16),
          paddingBottom: insets.bottom + 40,
        },
      ]}
    >
      <Text style={styles.pageTitle}>Settings</Text>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>App Skin</Text>
        <Text style={styles.sectionSub}>
          Choose a glass style for cards and buttons
        </Text>

        <View style={styles.skinsGrid}>
          {SKINS.map((s) => {
            const isActive = skin.name === s.name;
            return (
              <TouchableOpacity
                key={s.name}
                style={[
                  styles.skinCard,
                  isActive && styles.skinCardActive,
                ]}
                onPress={() => setSkin(s.name as SkinName)}
                activeOpacity={0.75}
              >
                <View style={styles.swatch}>
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: "#7a6a50" }]} />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: s.bg }]} />
                  <View style={[styles.glassPreview, { backgroundColor: s.btnBg, borderColor: s.border }]} />
                </View>
                <Text style={[styles.skinLabel, isActive && styles.skinLabelActive]}>
                  {s.label}
                </Text>
                {isActive && (
                  <View style={styles.checkBadge}>
                    <Feather name="check" size={12} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Help</Text>
        <TouchableOpacity
          style={styles.adminRow}
          onPress={() => setShowTutorial(true)}
          activeOpacity={0.7}
        >
          <Feather name="book-open" size={20} color="#8B6914" />
          <Text style={styles.adminRowText}>View Welcome Slides</Text>
          <Feather name="chevron-right" size={18} color="#b0a080" />
        </TouchableOpacity>
      </View>

      {user?.isAdmin && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Administration</Text>
          <TouchableOpacity
            style={styles.adminRow}
            onPress={() => router.push("/(main)/admin")}
            activeOpacity={0.7}
          >
            <Feather name="sliders" size={20} color="#8B6914" />
            <Text style={styles.adminRowText}>Admin Panel</Text>
            <Feather name="chevron-right" size={18} color="#b0a080" />
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#faf7f2",
  },
  content: {
    paddingHorizontal: 20,
    gap: 28,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#1a1a1a",
    marginBottom: 4,
  },
  section: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#8B6914",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  sectionSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#888",
    marginTop: -6,
  },
  skinsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  skinCard: {
    width: "47%",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#e8e0d0",
    backgroundColor: "#fff",
    padding: 14,
    gap: 10,
    position: "relative",
  },
  skinCardActive: {
    borderColor: "#8B6914",
    backgroundColor: "#fdf6e8",
  },
  swatch: {
    height: 80,
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  glassPreview: {
    width: "70%",
    height: "55%",
    borderRadius: 8,
    borderWidth: 1.5,
  },
  skinLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#555",
    textAlign: "center",
  },
  skinLabelActive: {
    color: "#8B6914",
  },
  checkBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#8B6914",
    alignItems: "center",
    justifyContent: "center",
  },
  adminRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e0d0",
  },
  adminRowText: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: "#1a1a1a",
  },
});
