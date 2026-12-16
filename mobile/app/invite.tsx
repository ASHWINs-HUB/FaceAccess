import { useState } from "react";
import { Linking } from "react-native";
import { useEffect } from "react";
import { router } from "expo-router";
import { Page, Action, Copy, Field } from "../components/ui";
import { parseInvitation, remember } from "../services/viewer";
export default function Invite() {
  const [value, set] = useState("");
  useEffect(() => {
    let current = true;
    function accept(url: string | null) {
      if (current && url && parseInvitation(url)) set(url);
    }
    Linking.getInitialURL()
      .then(accept)
      .catch(() => {});
    const sub = Linking.addEventListener("url", (event) => accept(event.url));
    return () => {
      current = false;
      sub.remove();
    };
  }, []);
  const token = parseInvitation(value);
  return (
    <Page back>
      <Copy title>Open an invitation</Copy>
      <Copy>
        Paste your FaceAccess link. The sample code opens the privacy notice
        without using your camera.
      </Copy>
      <Field
        label="Invitation link"
        placeholder="faceaccess://invite#…"
        secureTextEntry
        autoComplete="off"
        value={value}
        onChangeText={set}
        maxLength={128}
      />
      <Action
        label="Review privacy notice"
        onPress={
          token || value.trim() === "DEMO"
            ? () => {
                remember(token);
                set("");
                router.push("/consent");
              }
            : undefined
        }
      />
      <Action secondary label="Use sample code" onPress={() => set("DEMO")} />
    </Page>
  );
}
