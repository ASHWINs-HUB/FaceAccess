import "../global.css";
import { Stack, SplashScreen } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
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
  const [loaded, error] = useFonts({
    Regular: Inter_400Regular,
    Semi: Inter_600SemiBold,
    Bold: Inter_700Bold,
  });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <QueryClientProvider client={client}>
      <StatusBar style={p.dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: p.bg },
        }}
      />
    </QueryClientProvider>
  );
}
