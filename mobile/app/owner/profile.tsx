import { enableAlerts } from "../../services/notifications";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { Alert, Linking } from "react-native";
import { Page, Copy, Action } from "../../components/ui";
import { logout, useSession } from "../../services/session";
import { useState } from "react";
export default function Profile() {
  const session = useSession();
  const [privacy, expand] = useState(false);
  const [alerts, setAlerts] = useState(false);
  useEffect(() => {
    if (session)
      SecureStore.getItemAsync("alerts." + session.ownerId)
        .then((value) => setAlerts(value === "yes"))
        .catch(() => {});
  }, [session]);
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
          <Copy>
            Optional completion alerts contain no photos or names. When push is
            configured, your device token goes to the server and Expo.
          </Copy>
          <Action
            secondary
            label={alerts ? "Disable upload alerts" : "Enable upload alerts"}
            onPress={async () => {
              try {
                if (await enableAlerts(session.ownerId, !alerts))
                  setAlerts(!alerts);
                else Alert.alert("Notification permission denied");
              } catch {
                Alert.alert("Alerts unavailable");
              }
            }}
          />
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
