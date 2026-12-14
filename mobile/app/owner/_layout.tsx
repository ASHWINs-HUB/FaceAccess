import { Tabs } from "expo-router";
import { House, Images, UserRound } from "lucide-react-native";
import { usePalette } from "../../components/ui";
export default function OwnerTabs() {
  const p = usePalette();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: { backgroundColor: p.bg, borderTopColor: p.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: (props) => <House {...props} /> }}
      />
      <Tabs.Screen
        name="albums"
        options={{
          title: "My albums",
          tabBarIcon: (props) => <Images {...props} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: (props) => <UserRound {...props} />,
        }}
      />
    </Tabs>
  );
}
