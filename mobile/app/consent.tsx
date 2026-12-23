import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Page, Action, Copy } from "../components/ui";
import { configured, useSession } from "../services/session";
import { pending, remember, approve } from "../services/viewer";
export default function Consent() {
  const owner = useSession();
  const [token] = useState(pending);
  useEffect(() => () => remember(""), []);
  const enabled = !!token && configured;
  return (
    <Page back>
      <Copy title>Before your face check</Copy>
      <Copy>
        Research prototype for consenting adults. Three front-camera pictures
        will be sent to the server to check movement and compare your face only
        with this album.
      </Copy>
      <Copy>
        Temporary camera files are removed after the attempt. The server
        processes frames and face measurements in memory. It keeps short-lived
        fingerprints of frames to detect repeated submissions.
      </Copy>
      <Copy>
        Matching can miss you or mistake you for someone else. Motion checks can
        be fooled. Matching group photos may show other people. Sessions expire
        after ten minutes.
      </Copy>
      <Copy>You can decline and contact the owner instead.</Copy>
      {!enabled && (
        <Copy>
          Preview only. A configured native app and an invitation are required.
        </Copy>
      )}
      <Action
        label="Agree and continue"
        onPress={
          enabled
            ? () => {
                approve(token);
                router.push("/scanner");
              }
            : undefined
        }
      />
      <Action
        secondary
        label="Decline and exit"
        onPress={() => {
          remember("");
          router.dismissTo(owner ? "/owner" : "/");
        }}
      />
    </Page>
  );
}
