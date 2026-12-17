import { ownerPreview } from "../services/session";
import {
  Image,
  Text,
  View,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { Page, Action, Copy, usePalette } from "../components/ui";
import Artwork from "../components/Artwork";
export default function Welcome() {
  const p = usePalette();
  const { height } = useWindowDimensions();
  return (
    <Page>
      <View className="flex-row items-center justify-center gap-2">
        <Image
          source={require("../assets/mark.png")}
          style={{ width: 36, height: 36 }}
        />
        <Text style={{ fontFamily: "Bold", fontSize: 22, color: p.ink }}>
          FaceAccess
        </Text>
      </View>
      <View style={{ flex: 1, minHeight: 180, justifyContent: "center" }}>
        <View style={{ height: Math.min(300, height * 0.32) }}>
          <Artwork />
        </View>
      </View>
      <View style={{ gap: 12, marginBottom: 8 }}>
        <Copy title>
          Your Face. Your Photos.{"\n"}
          <Text style={{ color: p.accent }}>Your Privacy.</Text>
        </Copy>
        <Copy>
          {ownerPreview
            ? "Private albums for one test account. Use synthetic photos only. Face matching is off."
            : "Find your photos in a shared album with a live face check. No guest account needed."}
        </Copy>
      </View>
      {!ownerPreview && (
        <Action
          label="Open an invitation"
          onPress={() => router.push("/invite")}
        />
      )}
      <Action
        secondary={!ownerPreview}
        label="Create an account"
        onPress={() => router.push("/register")}
      />
      <Pressable
        accessibilityRole="button"
        className="items-center justify-center min-h-12"
        onPress={() => router.push("/login")}
      >
        <Copy>
          Already a member?{" "}
          <Text style={{ fontFamily: "Semi", color: p.accent }}>Sign in</Text>
        </Copy>
      </Pressable>
    </Page>
  );
}
