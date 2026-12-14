import { router } from "expo-router";
import { Page, Copy, Action } from "../../components/ui";
import Artwork from "../../components/Artwork";
import { View } from "react-native";
export default function Home() {
  return (
    <Page>
      <Copy title>FaceAccess</Copy>
      <View style={{ height: 240 }}>
        <Artwork />
      </View>
      <Copy title>Your private library</Copy>
      <Copy>
        Organize your photos into encrypted albums. Only upload photos you have
        permission to store.
      </Copy>
      <Action
        label="Manage albums"
        onPress={() => router.push("/owner/albums")}
      />
    </Page>
  );
}
