import "../global.css";
import { Stack, SplashScreen } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSession, restore } from "../services/session";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useFonts,
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { usePalette } from "../components/ui";
SplashScreen.preventAutoHideAsync();
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, gcTime: 0 } },
});
export default function Layout() {
  const p = usePalette();
  const session = useSession();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    restore()
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const [loaded, error] = useFonts({
    Regular: Inter_400Regular,
    Semi: Inter_600SemiBold,
    Bold: Inter_700Bold,
  });
  useEffect(() => {
    if (ready && (loaded || error)) SplashScreen.hideAsync();
  }, [loaded, error, ready]);
  if (!ready || (!loaded && !error)) return null;
  return (
    <QueryClientProvider client={client}>
      <StatusBar style={p.dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: p.bg },
        }}
      >
        <Stack.Protected guard={!session}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="invite" />
          <Stack.Screen name="consent" />
          <Stack.Screen name="scanner" />
        </Stack.Protected>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="owner" />
          <Stack.Screen name="album" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
