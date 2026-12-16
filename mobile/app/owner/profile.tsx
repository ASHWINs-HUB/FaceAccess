import { Alert, Linking } from "react-native";
import { Page, Copy, Action } from "../../components/ui";
import { logout, useSession } from "../../services/session";
import { useState } from "react";
export default function Profile() {
  const session = useSession();
  const [privacy, expand] = useState(false);
  if (!session) return null;
  return (
    <Page>
      <Copy title>Profile</Copy>
      <Copy>Owner account · {session.ownerId.slice(-6)}</Copy>
      <Copy>
        Signed in until {new Date(session.expiresAt).toLocaleTimeString()}.
        Signing out clears this device’s saved session.
      </Copy>
      <Action
        label="Privacy and security"
        secondary
        onPress={() => expand(!privacy)}
      />
      {privacy && (
        <>
          <Copy>
            Photo storage is private by default. Face indexing requires consent.
            Delete the photo to remove its face measurements.
          </Copy>
          <Copy>
            Invitations last 24 hours. Revoke an invitation in album settings to
            stop future requests. Saved copies and screenshots can remain.
          </Copy>
          <Action
            label="Manage camera permissions"
            secondary
            onPress={() =>
              Linking.openSettings().catch(() =>
                Alert.alert("Open device settings to change permissions."),
              )
            }
          />
        </>
      )}
      <Action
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
