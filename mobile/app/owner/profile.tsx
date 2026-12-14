import { Alert } from "react-native";
import { Page, Copy, Action } from "../../components/ui";
import { logout, useSession } from "../../services/session";
export default function Owner() {
  const session = useSession();
  if (!session) return null;
  return (
    <Page>
      <Copy title>Profile</Copy>
      <Copy>
        Signed in until {new Date(session.expiresAt).toLocaleTimeString()}. Sign
        out to remove the saved session on this device.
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
