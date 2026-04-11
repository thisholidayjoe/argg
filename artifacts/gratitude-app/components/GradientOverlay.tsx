import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, ViewStyle } from "react-native";

type Props = {
  style?: ViewStyle;
};

export function GradientOverlay({ style }: Props) {
  return (
    <LinearGradient
      colors={["rgba(0,0,0,0.0)", "rgba(0,0,0,0.3)", "rgba(0,0,0,0.65)"]}
      locations={[0, 0.5, 1]}
      style={[StyleSheet.absoluteFill, style]}
    />
  );
}
