import { Stack } from "expo-router";

export default function MainLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="home" />
      <Stack.Screen name="entry" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="complete" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="log" options={{ animation: "slide_from_bottom" }} />
      <Stack.Screen name="admin" options={{ animation: "slide_from_bottom" }} />
      <Stack.Screen name="profile" options={{ animation: "slide_from_bottom" }} />
    </Stack>
  );
}
