import { router } from "expo-router";
import { Page, Action, Copy } from "../components/ui";
export default function Consent() {
  return (
    <Page back>
      <Copy title>Before your face check</Copy>
      <Copy>
        With your permission, FaceAccess will compare a short live camera
        sequence with faces in this album only.
      </Copy>
      <Copy>
        Camera frames and your face measurements will be discarded after the
        check. Your photo access will expire after 10 minutes or when you end
        the session.
      </Copy>
      <Copy>
        Matching can miss you or mistake you for someone else. Group photos may
        include other people. You can decline and ask the album owner for help.
      </Copy>
      <Copy>
        Preview only. No camera access or consent collection is active.
      </Copy>
      <Action label="Agree and continue" />
      <Action
        secondary
        label="Decline and exit"
        onPress={() => router.replace("/")}
      />
    </Page>
  );
}
