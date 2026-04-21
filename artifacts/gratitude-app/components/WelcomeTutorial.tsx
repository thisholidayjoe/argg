import { useTheme } from "@/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Dimensions,
  Modal,
  Platform,
  Linking,
  ImageBackground,
  ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const PANEL_BG: ImageSourcePropType[] = [
  require("@/assets/images/daily_bg_1.png"),
  require("@/assets/images/daily_bg_2.png"),
  require("@/assets/images/daily_bg_3.png"),
];

type Panel = {
  id: string;
  heading: string | null;
  body: React.ReactNode;
  link: string | null;
};

const PANELS: Panel[] = [
  {
    id: "1",
    heading: "Some days feel easy.\nSome days feel hard.",
    body: "All days offer one moment of either:\nAdventure. Romance. Grit. Grace.",
    link: null,
  },
  {
    id: "2",
    heading: "A great day is one you feel grateful for.",
    body: "Being grateful only takes 30 seconds to reflect and write it down.",
    link: null,
  },
  {
    id: "3",
    heading: null,
    body: (
      <>
        <Text>{"Each day, log at least one gratitude from yesterday.\n\nIn a few days, see how life starts to feel like "}</Text>
        <Text style={{ fontStyle: "italic" }}>{"real living"}</Text>
        <Text>{".\n\nDon't live dying.\nDie Living."}</Text>
      </>
    ),
    link: null,
  },
];

interface Props {
  visible: boolean;
  onDone: () => void;
}

export function WelcomeTutorial({ visible, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const { skin } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const goTo = (index: number) => {
    listRef.current?.scrollToIndex({ index, animated: true });
    setActiveIndex(index);
  };

  const handleNext = () => {
    if (activeIndex < PANELS.length - 1) {
      goTo(activeIndex + 1);
    } else {
      onDone();
    }
  };

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index: number | null }> }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setActiveIndex(viewableItems[0].index);
      }
    }
  ).current;

  const renderPanel = ({ item, index }: { item: typeof PANELS[number]; index: number }) => (
    <ImageBackground
      source={PANEL_BG[index % PANEL_BG.length]}
      style={styles.panel}
      resizeMode="cover"
    >
      <LinearGradient
        colors={["rgba(0,0,0,0.35)", "rgba(0,0,0,0.6)", "rgba(0,0,0,0.72)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.card}>
        <Image
          source={require("@/assets/images/argg-logo-white.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        {item.heading && (
          <Text style={styles.heading}>{item.heading}</Text>
        )}
        <Text style={[styles.body, !item.heading && styles.bodyAlone]}>
          {item.body}
        </Text>
        {item.link && (
          <TouchableOpacity
            onPress={() => Linking.openURL("https://argg.app")}
            activeOpacity={0.7}
            style={styles.linkRow}
          >
            <Text style={styles.link}>{item.link}</Text>
            <Feather name="arrow-right" size={13} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
        )}
      </View>
    </ImageBackground>
  );

  const footerHeight = insets.bottom + (Platform.OS === "web" ? 28 : 12) + 140;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
    >
      <View style={styles.container}>
        <FlatList
          ref={listRef}
          data={PANELS}
          renderItem={renderPanel}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ viewAreaCoveragePercentThreshold: 50 }}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          style={{ flex: 1 }}
        />

        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.55)"]}
          style={[
            styles.footer,
            {
              paddingBottom:
                insets.bottom + (Platform.OS === "web" ? 28 : 12),
            },
          ]}
        >
          <View style={styles.dots}>
            {PANELS.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => goTo(i)}
                style={[styles.dot, i === activeIndex && styles.dotActive]}
              />
            ))}
          </View>

          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: skin.btnBg }]}
            onPress={handleNext}
            activeOpacity={0.8}
          >
            <Text style={[styles.nextBtnText, { color: skin.btnText }]} numberOfLines={1}>
              {activeIndex < PANELS.length - 1 ? "Next" : "Get started"}
            </Text>
            {activeIndex < PANELS.length - 1 ? (
              <Feather name="arrow-right" size={18} color={skin.btnText} />
            ) : null}
          </TouchableOpacity>

          <TouchableOpacity onPress={onDone} style={styles.skipBtn}>
            <Text style={styles.skipText} numberOfLines={1}>Skip</Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  panel: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  card: {
    alignItems: "center",
    gap: 20,
    maxWidth: 380,
    width: "100%",
  },
  logo: {
    width: 180,
    height: 84,
    marginBottom: 8,
  },
  heading: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: "#ffffff",
    textAlign: "center",
    lineHeight: 32,
  },
  body: {
    fontSize: 17,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
    lineHeight: 26,
  },
  bodyAlone: {
    fontSize: 20,
    fontFamily: "Inter_500Medium",
    color: "#ffffff",
    lineHeight: 30,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  link: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.75)",
    textDecorationLine: "underline",
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 28,
    paddingTop: 24,
    gap: 14,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  dots: {
    flexDirection: "row",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  dotActive: {
    width: 24,
    backgroundColor: "#ffffff",
  },
  nextBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#8B6914",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 36,
    width: "100%",
    justifyContent: "center",
  },
  nextBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#ffffff",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  skipBtn: {
    paddingVertical: 4,
  },
  skipText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "rgba(255,255,255,0.4)",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
});
