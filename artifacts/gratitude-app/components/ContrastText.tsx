import React from "react";
import { Text, TextStyle, StyleSheet, Platform } from "react-native";

type Props = {
  children: React.ReactNode;
  style?: TextStyle | TextStyle[];
  light?: boolean;
};

export function ContrastText({ children, style, light = false }: Props) {
  return (
    <Text style={[styles.base, light ? styles.light : styles.dark, style]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: Platform.OS === "ios" ? "Inter_600SemiBold" : "Inter_600SemiBold",
  },
  light: {
    color: "#ffffff",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  dark: {
    color: "#1a1006",
    textShadowColor: "rgba(255,255,255,0.4)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
