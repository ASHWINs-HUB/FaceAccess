import { Alert } from "react-native";
import { Page, Copy, Action } from "../components/ui";
import { logout, useSession } from "../services/session";
export default function Owner() {
  const session = useSession();
  if (!session) return null;
  return (
    <Page>
      <Copy title>My albums</Copy>
      <Copy>
        Signed in until {new Date(session.expiresAt).toLocaleTimeString()}.
        Album creation is coming in the next phase.
      </Copy>
      <Action
        secondary
        label="Sign out"
        onPress={() =>
          logout().catch(() =>
            Alert.alert(
              "Sign-out incomplete",
              "Your token may remain valid until it expires. Avoid sharing this device.",
            ),
          )
        }
      />
    </Page>
  );
}
