import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, StyleSheet, View } from "react-native";

const { width: W, height: H } = Dimensions.get("window");

const COLORS = [
  "#f0c060", "#ef4444", "#3b82f6", "#10b981",
  "#8b5cf6", "#f97316", "#ec4899", "#facc15",
];

function randomBetween(a: number, b: number) {
  return a + Math.random() * (b - a);
}

type Particle = {
  x: Animated.Value;
  y: Animated.Value;
  rot: Animated.Value;
  opacity: Animated.Value;
  color: string;
  size: number;
  isCircle: boolean;
};

const PARTICLE_COUNT = 48;

function createParticles(): Particle[] {
  return Array.from({ length: PARTICLE_COUNT }, () => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    rot: new Animated.Value(0),
    opacity: new Animated.Value(1),
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    size: randomBetween(7, 14),
    isCircle: Math.random() > 0.5,
  }));
}

export default function Confetti({ onDone }: { onDone?: () => void }) {
  const particles = useRef<Particle[]>(createParticles()).current;

  useEffect(() => {
    const animations = particles.map((p) => {
      const targetX = randomBetween(-W * 0.6, W * 0.6);
      const targetY = randomBetween(-H * 0.55, H * 0.1);
      const duration = randomBetween(1200, 2200);
      const delay = randomBetween(0, 200);

      return Animated.parallel([
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(p.x, { toValue: targetX, duration, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(p.y, { toValue: targetY, duration, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(p.rot, { toValue: randomBetween(-720, 720), duration, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(delay + duration * 0.55),
          Animated.timing(p.opacity, { toValue: 0, duration: duration * 0.45, useNativeDriver: true }),
        ]),
      ]);
    });

    Animated.parallel(animations).start(() => {
      onDone?.();
    });
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.particle,
            {
              width: p.size,
              height: p.isCircle ? p.size : p.size * 0.5,
              borderRadius: p.isCircle ? p.size / 2 : 2,
              backgroundColor: p.color,
              opacity: p.opacity,
              transform: [
                { translateX: p.x },
                { translateY: p.y },
                {
                  rotate: p.rot.interpolate({
                    inputRange: [-720, 720],
                    outputRange: ["-720deg", "720deg"],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: "absolute",
    top: "50%",
    left: "50%",
  },
});
