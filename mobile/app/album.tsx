import { localCompletion, notificationTarget } from "../services/notifications";
import QRCode from "react-native-qrcode-svg";
import { useState } from "react";
import { Alert, Pressable, Share, Switch, View } from "react-native";
import { Image } from "expo-image";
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
  async function upload(assets: Picker.ImagePickerAsset[], consent = false) {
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
          consent,
          a === assets[assets.length - 1] && target !== "local" ? target : "",
        );
        if (response.data.status === "DUPLICATE") duplicates++;
        if (response.data.status === "INDEXED") indexed++;
        if (response.data.status === "NO_FACES") empty++;
      },
      (count) => setMessage("Processed " + count + " of " + assets.length),
    );
    setFailed(errors);
    setMessage(
      assets.length -
        errors.length -
        duplicates +
        " stored · " +
        duplicates +
        " duplicates · " +
        errors.length +
        " failed" +
        (consent
          ? " · " + indexed + " indexed · " + empty + " without detected faces"
          : ""),
    );
    if (target === "local") await localCompletion().catch(() => {});
    await photos.refetch();
  }
  function review(assets: Picker.ImagePickerAsset[]) {
    if (ownerPreview) {
      Alert.alert(
        "Store encrypted photos?",
        "Only upload synthetic test images. No faces will be analyzed.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Store only", onPress: () => run(() => upload(assets)) },
        ],
      );
      return;
    }
    Alert.alert(
      "How should we store these photos?",
      "Storage alone does not analyze faces. Research indexing creates encrypted face measurements for matching until the photo is deleted. Choose it only for synthetic images or if everyone pictured agreed to biometric processing.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Store only", onPress: () => run(() => upload(assets)) },
        {
          text: "Consent confirmed · Index",
          onPress: () => run(() => upload(assets, true)),
        },
      ],
    );
  }
  async function pick() {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 1,
    });
    if (!result.canceled) review(result.assets);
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
  return (
    <Page back>
      <Copy title>{info.data.title}</Copy>
      <Copy>
        Private · JPEG or PNG up to 10 MiB and 20 MP. Use consented images only.
      </Copy>
      <Action label="Add photos" onPress={busy ? undefined : () => run(pick)} />
      {!!message && <Copy>{message}</Copy>}
      {!!failed.length && (
        <Action
          secondary
          label="Retry failed photos"
          onPress={busy ? undefined : () => review(failed)}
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
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {photos.data?.map((photo, i) => (
          <Pressable
            key={photo}
            style={{ width: "32%", aspectRatio: 1 }}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={"Remove photo " + (i + 1)}
            onPress={() =>
              confirm("Delete photo?", async () => {
                await api.deletePhoto(id, photo);
                await photos.refetch();
              })
            }
          >
            <Image
              cachePolicy="none"
              style={{
                flex: 1,
                borderRadius: 12,
                backgroundColor: "#68759033",
              }}
              source={api.source(id, photo)}
              onError={() => setMessage("Some images could not be opened.")}
            />
          </Pressable>
        ))}
      </View>
      {!!photos.data?.length && <Copy>Tap a photo to request removal.</Copy>}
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
