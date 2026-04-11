import { useAuth } from "@/context/AuthContext";
import { MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { Tabs, router } from "expo-router";
import React from "react";
import { View, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const TAB_ICONS: Record<string, React.ReactNode> = {
    home: (focused: boolean) => (
      <MaterialCommunityIcons
        name="hands-pray"
        size={26}
        color={focused ? "#8B6914" : "#b0a080"}
      />
    ),
    log: (focused: boolean) => (
      <MaterialCommunityIcons
        name="notebook-edit-outline"
        size={25}
        color={focused ? "#8B6914" : "#b0a080"}
      />
    ),
    profile: (focused: boolean) => (
      <Feather
        name="user"
        size={24}
        color={focused ? "#8B6914" : "#b0a080"}
      />
    ),
  };

  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom || (Platform.OS === "web" ? 12 : 8) }]}>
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
            <View style={[styles.iconWrap, isFocused && styles.iconWrapActive]}>
              {typeof iconRenderer === "function" ? iconRenderer(isFocused) : null}
            </View>
          </TouchableOpacity>
        );
      })}

      {user?.isAdmin && (
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => router.push("/(main)/admin")}
          activeOpacity={0.7}
        >
          <View style={styles.iconWrap}>
            <Feather name="settings" size={22} color="#b0a080" />
          </View>
        </TouchableOpacity>
      )}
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
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#faf7f2",
    borderTopWidth: 1,
    borderTopColor: "#e8e0d0",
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
  iconWrapActive: {
    backgroundColor: "#f4ece0",
  },
});
