import { localCompletion, notificationTarget } from "../services/notifications";
import QRCode from "react-native-qrcode-svg";
import { useState, useRef } from "react";
import { Alert, Share, Switch, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { remember } from "../services/viewer";
import * as Picker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Page, Copy, Action, Field } from "../components/ui";
import { library, uploadBatch } from "../services/albums";
import { ownerPreview, useSession } from "../services/session";
export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  if (!session || typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id))
    return (
      <Page back>
        <Copy>Album unavailable.</Copy>
      </Page>
    );
  return <Album id={id} token={session.accessToken} owner={session.ownerId} />;
}
function Album({
  id,
  token,
  owner,
}: {
  id: string;
  token: string;
  owner: string;
}) {
  const api = library(token);
  const camera = useRef<CameraView>(null);
          key={String(front)}
  const [permission, request] = useCameraPermissions();
  const [shooting, shoot] = useState(false);
  const [ready, setReady] = useState(false);
  const [front, flip] = useState(false);
  const cache = useQueryClient();
  const info = useQuery({
    queryKey: ["album", owner, id],
    queryFn: () => api.detail(id),
  });
  const photos = useQuery({
    queryKey: ["photos", owner, id],
    queryFn: () => api.photos(id),
  });
  const [name, setName] = useState("");
  const [exportsAllowed, allow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState<Picker.ImagePickerAsset[]>([]);
  const [link, setLink] = useState("");
  const [settings, show] = useState(false);
  const activity = useQuery({
    queryKey: ["activity", owner, id],
    queryFn: () => api.activity(id),
    enabled: settings,
    refetchInterval: settings ? 15000 : false,
  });
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch {
      Alert.alert("Action failed", "Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  function confirm(label: string, task: () => Promise<void>) {
    Alert.alert(label, "This permanently removes the selected content.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => run(task) },
    ]);
  }
  async function upload(assets: Picker.ImagePickerAsset[], captured = false) {
    const target = await notificationTarget(owner).catch(() => "local");
    let duplicates = 0;
    let indexed = 0,
      empty = 0;
    setFailed([]);
    setMessage("Uploading " + assets.length + " photos…");
    const errors = await uploadBatch(
      assets,
      async (a) => {
        const response = await api.upload(
          id,
          a,
          true,
          a === assets[assets.length - 1] && target !== "local" ? target : "",
        );
        if (response.data.status === "DUPLICATE") duplicates++;
        if (response.data.status === "INDEXED") indexed++;
        if (response.data.status === "NO_FACES") empty++;
      },
      (count) => setMessage("Processed " + count + " of " + assets.length),
    );
    setFailed(captured ? [] : errors);
    setMessage(
      [
        indexed + " saved",
        duplicates + " duplicates",
        empty + " skipped (no face)",
        errors.length +
          (captured && errors.length ? " failed · retake photo" : " failed"),
      ].join(" · "),
    );
    if (target === "local") await localCompletion().catch(() => {});
    await photos.refetch();
  }
  function consent(task: () => Promise<void>) {
    Alert.alert(
      "Protect each photo with a face check?",
      "Use synthetic images for testing. Face measurements are encrypted and kept until deletion. Everyone pictured must agree. Anyone matching a face can see the whole photo, including other people.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Consent confirmed", onPress: () => run(task) },
      ],
    );
  }
  async function openCamera() {
    if (!permission?.granted && !(await request()).granted) {
      setMessage("Allow camera access in Settings to take photos.");
      return;
    }
    setReady(false);
    shoot(true);
  }
  async function capture() {
    const picture = await camera.current?.takePictureAsync({
      quality: 0.85,
      exif: false,
    });
    if (!picture) throw Error();
    shoot(false);
    try {
      await upload(
        [
          {
            uri: picture.uri,
            width: picture.width,
            height: picture.height,
            mimeType: "image/jpeg",
          },
        ],
        true,
      );
    } finally {
      try {
        const file = new File(picture.uri);
        if (file.exists) file.delete();
      } catch {
        Alert.alert(
          "Clear the app cache",
          "The temporary camera file could not be removed.",
        );
      }
    }
  }
  async function pick() {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 1,
    });
    if (!result.canceled) consent(() => upload(result.assets));
  }
  async function invalidate() {
    await cache.invalidateQueries({ queryKey: ["albums", owner] });
  }
  if (!info.data)
    return (
      <Page back>
        {info.isError ? (
          <Action label="Retry opening album" onPress={() => info.refetch()} />
        ) : (
          <Copy>Opening album…</Copy>
        )}
      </Page>
    );
  if (shooting)
    return (
      <Page>
        <Copy title>{info.data.title}</Copy>
        <CameraView
          key={String(front)}
          ref={camera}
          style={{ aspectRatio: 3 / 4, borderRadius: 20 }}
          facing={front ? "front" : "back"}
          onCameraReady={() => setReady(true)}
          onMountError={() => {
            shoot(false);
            setMessage("Camera unavailable.");
          }}
        />
        <Copy>
          Keep faces clear and well lit. Taking a photo sends it for matching
          immediately.
        </Copy>
        <Action
          label="Capture and protect"
          onPress={ready && !busy ? () => run(capture) : undefined}
        />
        <Action
          secondary
          label="Switch camera"
          onPress={
            busy
              ? undefined
              : () => {
                  setReady(false);
                  flip(!front);
                }
          }
        />
        <Action
          secondary
          label="Cancel"
          onPress={busy ? undefined : () => shoot(false)}
        />
      </Page>
    );
  return (
    <Page back>
      <Copy title>{info.data.title}</Copy>
      <Copy>
        Everyone scans to see their own photos, including the photographer. A
        shared link opens the face check.
      </Copy>
      {ownerPreview ? (
        <Copy>
          Face checks are unavailable on this server. Uploads are paused.
        </Copy>
      ) : (
        <>
          <Action
            label="Take a photo"
            onPress={busy ? undefined : () => consent(openCamera)}
          />
          <Action
            secondary
            label="Add photos"
            onPress={busy ? undefined : () => run(pick)}
          />
          <Action
            label="Scan to see my photos"
            onPress={
              busy || !photos.data?.length
                ? undefined
                : () =>
                    run(async () => {
                      remember(await api.scan(id));
                      router.push("/consent");
                    })
            }
          />
        </>
      )}
      {!!message && <Copy>{message}</Copy>}
      {!!failed.length && (
        <Action
          secondary
          label="Retry failed photos"
          onPress={busy ? undefined : () => consent(() => upload(failed))}
        />
      )}
      {photos.isLoading && <Copy>Loading photos…</Copy>}
      {photos.isError && (
        <Action
          secondary
          label="Retry loading photos"
          onPress={() => photos.refetch()}
        />
      )}
      {photos.data?.length === 0 && (
        <Copy>No photos yet. Choose up to ten at a time.</Copy>
      )}
      {!!photos.data?.length && (
        <Copy>
          {photos.data.length} of 100 · JPEG or PNG up to 10 MiB and 20 MP
        </Copy>
      )}
      <Action
        secondary
        label={settings ? "Close settings" : "Album settings"}
        onPress={busy ? undefined : () => show(!settings)}
      />
      {settings && (
        <>
          <Field
            label="Rename album"
            value={name}
            onChangeText={setName}
            maxLength={80}
          />
          <Action
            label="Save name"
            onPress={
              !busy && name.trim()
                ? () =>
                    run(async () => {
                      await api.rename(id, name.trim());
                      await invalidate();
                      await info.refetch();
                      setName("");
                    })
                : undefined
            }
          />
          {!ownerPreview && (
            <>
              <Copy title>Invitation</Copy>
              {activity.data && (
                <Copy>
                  {activity.data.active
                    ? "Active until " +
                      new Date(activity.data.expiresAt).toLocaleString() +
                      " · " +
                      (activity.data.allowDownload
                        ? "Export allowed"
                        : "View only") +
                      " · " +
                      activity.data.completedChecks +
                      " completed checks"
                    : "No active invitation"}
                </Copy>
              )}
              <Copy>
                Research only. Links expire after 24 hours. Generating a link
                revokes the previous link and sessions.
              </Copy>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Copy>Allow exports on next link</Copy>
                <Switch
                  accessibilityLabel="Allow exports on next link"
                  value={exportsAllowed}
                  onValueChange={(v) => {
                    allow(v);
                    setLink("");
                  }}
                />
              </View>
              <Action
                label="Generate link and QR code"
                onPress={
                  busy
                    ? undefined
                    : () =>
                        run(async () => {
                          const link = await api.invite(id, exportsAllowed);
                          setLink(link);
                          activity.refetch();
                          setMessage("Invitation created.");
                        })
                }
              />
              {!!link && (
                <>
                  <View
                    style={{
                      alignSelf: "center",
                      backgroundColor: "white",
                      padding: 18,
                      borderRadius: 16,
                    }}
                  >
                    <QRCode value={link} size={192} />
                  </View>
                  <Action
                    label="Share invitation"
                    onPress={() =>
                      run(async () => {
                        await Share.share({ message: link });
                      })
                    }
                  />
                </>
              )}
              <Action
                secondary
                label="Revoke invitation"
                onPress={
                  busy
                    ? undefined
                    : () =>
                        run(async () => {
                          await api.revoke(id);
                          activity.refetch();
                          setLink("");
                          setMessage("Invitation revoked.");
                        })
                }
              />
            </>
          )}
          {photos.data?.map((photo) => (
            <Action
              key={photo}
              secondary
              label={"Delete locked photo · " + photo.slice(0, 8)}
              onPress={
                busy
                  ? undefined
                  : () =>
                      confirm(
                        "Delete photo " + photo.slice(0, 8) + "?",
                        async () => {
                          await api.deletePhoto(id, photo);
                          await photos.refetch();
                        },
                      )
              }
            />
          ))}
          <Action
            secondary
            label="Delete album"
            onPress={
              busy
                ? undefined
                : () =>
                    confirm("Delete album and all photos?", async () => {
                      await api.remove(id);
                      await invalidate();
                      router.replace("/owner/albums");
                    })
            }
          />
        </>
      )}
    </Page>
  );
}
