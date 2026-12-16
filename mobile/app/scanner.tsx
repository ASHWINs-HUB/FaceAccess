import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { AppState, View, Alert } from "react-native";
import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Page, Action, Copy } from "../components/ui";
import {
  begin,
  verify,
  end,
  approvedInvitation,
  remember,
  Challenge,
  Result,
} from "../services/viewer";
import axios from "axios";

export default function Scanner() {
  const camera = useRef<CameraView>(null);
  const [permission, ask] = useCameraPermissions();
  const [secret] = useState(approvedInvitation);
  const [challenge, setChallenge] = useState<Challenge>();
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<Result>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paths = useRef<string[]>([]);
  const session = useRef("");
  const active = useRef(false);
  const lock = useRef(false);
  const abort = useRef(new AbortController());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function cleanup() {
    for (const uri of paths.current.splice(0)) {
      try {
        const file = new File(uri);
        if (file.exists) file.delete();
      } catch {
        Alert.alert(
          "Temporary file cleanup failed",
          "Clear the app cache before sharing this device.",
        );
      }
    }
  }
  function stop() {
    active.current = false;
    abort.current.abort();
    clearTimeout(timer.current);
    cleanup();
    if (session.current) {
      end(session.current).catch(() => {});
      session.current = "";
    }
  }
  function exit() {
    stop();
    router.dismissAll();
    router.replace("/");
  }
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      remember("");
      abort.current = new AbortController();
      const sub = AppState.addEventListener("change", (state) => {
        if (
          state === "background" &&
          active.current &&
          timer.current !== undefined
        )
          exit();
      });
      return () => {
        sub.remove();
        stop();
      };
    }, []),
  );
  async function run(task: () => Promise<void>) {
    if (lock.current || !active.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      cleanup();
      clearTimeout(timer.current);
      setChallenge(undefined);
      setReady(false);
      setStep(0);
      const code = axios.isAxiosError(e) ? e.response?.status : 0;
      setError(
        code === 503
          ? "Research verification is unavailable."
          : code === 429
            ? "Too many attempts. Wait a minute."
            : "Check failed. Confirm your invitation and try again in good light.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function start() {
    setError("");
    if (!permission?.granted && !(await ask()).granted) {
      setError(
        "Camera access is required. You can enable it in device settings or exit.",
      );
      return;
    }
    if (!active.current) return;
    const next = await begin(secret);
    if (!active.current) return;
    setChallenge(next);
    timer.current = setTimeout(() => {
      Alert.alert("Challenge expired");
      exit();
    }, 60000);
  }
  async function capture() {
    if (!camera.current || !challenge) return;
    const image = await camera.current.takePictureAsync({
      quality: 0.45,
      exif: false,
    });
    paths.current.push(image.uri);
    if (!active.current) {
      cleanup();
      return;
    }
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    setStep(3);
    try {
      const response = await verify(
        challenge,
        paths.current,
        abort.current.signal,
      );
      if (!active.current) {
        end(response.token).catch(() => {});
        return;
      }
      clearTimeout(timer.current);
      session.current = response.token;
      setResult(response);
      timer.current = setTimeout(
        exit,
        Math.max(0, Date.parse(response.expiresAt) - Date.now()),
      );
    } finally {
      cleanup();
    }
  }
  if (result)
    return (
      <Page>
        <Copy title>Check complete</Copy>
        <Copy>
          {result.matchedCount} potential photo matches. Research results only.
          No photos are available in this build.
        </Copy>
        <Action label="End session" onPress={exit} />
      </Page>
    );
  const instruction =
    step === 1
      ? "Tilt your head toward your " + challenge?.direction + " shoulder"
      : "Look straight ahead";
  return (
    <Page>
      <Copy title>
        {step === 3 ? "Checking your face…" : "Live face check"}
      </Copy>
      {!secret ? (
        <Copy>Open your invitation and review the privacy notice first.</Copy>
      ) : !challenge ? (
        <>
          <Copy>
            Use even light and keep just one face in view. You’ll have 60
            seconds after starting.
          </Copy>
          {!!error && <Copy>{error}</Copy>}
          <Action
            label={busy ? "Starting…" : "Start camera check"}
            onPress={busy ? undefined : () => run(start)}
          />
        </>
      ) : step < 3 ? (
        <>
          <Copy>
            Step {step + 1} of 3 · {instruction}
          </Copy>
          <View style={{ height: 330, borderRadius: 28, overflow: "hidden" }}>
            <CameraView
              ref={camera}
              style={{ flex: 1 }}
              facing="front"
              mirror={false}
              onCameraReady={() => setReady(true)}
              onMountError={() => {
                cleanup();
                setError("Camera unavailable.");
                setChallenge(undefined);
                clearTimeout(timer.current);
                setStep(0);
                setReady(false);
              }}
            />
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                height: 270,
                width: 204,
                alignSelf: "center",
                top: 30,
                borderRadius: 110,
                borderColor: "#22D3EE",
                borderWidth: 2,
              }}
            />
          </View>
          <Action
            label="Capture step"
            onPress={ready && !busy ? () => run(capture) : undefined}
          />
        </>
      ) : (
        <Copy>Comparing only with the invited album…</Copy>
      )}
      <Action secondary label="Cancel" onPress={exit} />
    </Page>
  );
}
