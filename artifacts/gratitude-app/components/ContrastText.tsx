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
  },
  dark: {
    color: "#1a1006",
  },
});
