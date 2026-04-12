import { useTheme } from "@/context/ThemeContext";
import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { View, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const CHARCOAL = "#1a1a1e";
const CHARCOAL_BORDER = "#2c2c30";
const ICON_INACTIVE = "rgba(255,255,255,0.32)";

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { skin } = useTheme();

  const TAB_ICONS: Record<string, (focused: boolean) => React.ReactNode> = {
    home: (focused) => (
      <MaterialCommunityIcons
        name="hands-pray"
        size={26}
        color={focused ? skin.accent : ICON_INACTIVE}
      />
    ),
    log: (focused) => (
      <MaterialCommunityIcons
        name="notebook-edit-outline"
        size={25}
        color={focused ? skin.accent : ICON_INACTIVE}
      />
    ),
    profile: (focused) => (
      <Feather
        name="user"
        size={24}
        color={focused ? skin.accent : ICON_INACTIVE}
      />
    ),
    settings: (focused) => (
      <Feather
        name="settings"
        size={22}
        color={focused ? skin.accent : ICON_INACTIVE}
      />
    ),
  };

  return (
    <View
      style={[
        styles.tabBar,
        { paddingBottom: insets.bottom || (Platform.OS === "web" ? 12 : 8) },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const iconRenderer = TAB_ICONS[route.name];

        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tabItem}
            onPress={onPress}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
          >
            <View
              style={[
                styles.iconWrap,
                isFocused && { backgroundColor: skin.accentSubtle },
              ]}
            >
              {iconRenderer ? iconRenderer(isFocused) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <CustomTabBar {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="log" />
      <Tabs.Screen name="profile" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: "row",
    backgroundColor: CHARCOAL,
    borderTopWidth: 1,
    borderTopColor: CHARCOAL_BORDER,
    paddingTop: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 36,
    borderRadius: 18,
  },
});
