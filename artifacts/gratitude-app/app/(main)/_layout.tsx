import { useAuth } from "@/context/AuthContext";
import { router, Stack } from "expo-router";
import { useEffect } from "react";

export default function MainLayout() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/(auth)/login");
    }
  }, [user, isLoading]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="entry" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="complete" options={{ animation: "slide_from_right" }} />
      <Stack.Screen name="admin" options={{ animation: "slide_from_bottom" }} />
    </Stack>
  );
}
