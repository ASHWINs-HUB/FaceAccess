import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export async function enableAlerts(owner: string, enabled: boolean) {
  if (enabled) {
    const notifications = await import("expo-notifications");
    if (Platform.OS === "android")
      await notifications.setNotificationChannelAsync("processing", {
        name: "Upload completion",
        importance: notifications.AndroidImportance.DEFAULT,
      });
    if (!(await notifications.requestPermissionsAsync()).granted) return false;
  }
  await SecureStore.setItemAsync("alerts." + owner, enabled ? "yes" : "no");
  return true;
}
export async function notificationTarget(owner: string) {
  if ((await SecureStore.getItemAsync("alerts." + owner)) !== "yes") return "";
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (!projectId) return "local";
  const notifications = await import("expo-notifications");
  return (await notifications.getExpoPushTokenAsync({ projectId })).data;
}
export async function localCompletion() {
  const notifications = await import("expo-notifications");
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  await notifications.scheduleNotificationAsync({
    content: {
      title: "FaceAccess",
      body: "Processing finished. Open the app to review your upload.",
    },
    trigger: Platform.OS === "android" ? { channelId: "processing" } : null,
  });
}
