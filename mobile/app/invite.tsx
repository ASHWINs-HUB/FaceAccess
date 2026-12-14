import { useState } from "react";
import { router } from "expo-router";
import { Page, Action, Copy, Field } from "../components/ui";
export default function Invite() {
  const [value, set] = useState("");
  return (
    <Page back>
      <Copy title>Open an invitation</Copy>
      <Copy>
        Try the sample invitation to review how face matching will work. Real
        invitations are not connected yet.
      </Copy>
      <Field
        label="Sample invitation"
        placeholder="DEMO"
        value={value}
        onChangeText={set}
        maxLength={4}
      />
      <Action
        label="Review privacy notice"
        onPress={
          value.trim().toUpperCase() === "DEMO"
            ? () => router.push("/consent")
            : undefined
        }
      />
      <Action secondary label="Use sample code" onPress={() => set("DEMO")} />
    </Page>
  );
}
