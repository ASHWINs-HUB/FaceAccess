import { useEffect, useRef, useState } from "react";
import {
  View,
  Pressable,
  Modal,
  Alert,
  useWindowDimensions,
  FlatList,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";
import { Action, Copy, Page, usePalette } from "../components/ui";
import { gallery, GalleryData, photoSource } from "../services/viewer";

export default function Gallery({
  token,
  exit,
}: {
  token: string;
  exit: () => void;
}) {
  const [data, setData] = useState<GalleryData>();
  const [selected, select] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [retry, refresh] = useState(0);
  const active = useRef(false);
  const p = usePalette();
  const { width } = useWindowDimensions();
  useEffect(() => {
    active.current = true;
    let running = false;
    const abort = new AbortController();
    async function load() {
      if (running) return;
      running = true;
      try {
        const next = await gallery(token, abort.signal);
        if (abort.signal.aborted) return;
        setData(next);
        select((old) => (old && next.ids.includes(old) ? old : undefined));
        setError(false);
      } catch {
        if (!abort.signal.aborted) {
          setData(undefined);
          select(undefined);
          setError(true);
        }
      } finally {
        running = false;
      }
    }
    load();
    const timer = setInterval(load, 10000);
    return () => {
      active.current = false;
      abort.abort();
      clearInterval(timer);
    };
  }, [token, retry]);
  async function download() {
    if (!selected || !data?.allowDownload || busy) return;
    setBusy(true);
    const target = new File(Paths.cache, "FaceAccess-" + Date.now() + ".jpg");
    try {
      const source = photoSource(token, selected, "download");
      await File.downloadFileAsync(source.uri, target, {
        headers: source.headers,
      });
      if (active.current)
        await Sharing.shareAsync(target.uri, {
          mimeType: "image/jpeg",
          dialogTitle: "Save or share your photo",
        });
    } catch {
      if (active.current)
        Alert.alert(
          "Export unavailable",
          "Check your connection and the album permissions.",
        );
    } finally {
      try {
        if (target.exists) target.delete();
      } catch {
        Alert.alert(
          "Clear your app cache",
          "The temporary export could not be removed.",
        );
      }
      setBusy(false);
    }
  }
  if (!data)
    return (
      <Page>
        <Copy title>Your photos</Copy>
        {error ? (
          <>
            <Copy>
              Access may have ended. Check your connection or ask the owner for
              a new invitation.
            </Copy>
            <Action label="Try again" onPress={() => refresh((n) => n + 1)} />
          </>
        ) : (
          <>
            <Copy>Checking access…</Copy>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderRadius: 12,
                    backgroundColor: p.line,
                  }}
                />
              ))}
            </View>
          </>
        )}
        <Action secondary label="End session" onPress={exit} />
      </Page>
    );
  const index = selected ? data.ids.indexOf(selected) : -1;
  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: p.bg,
        paddingHorizontal: 20,
        gap: 14,
        paddingVertical: 14,
      }}
    >
      <Copy title>Your photos</Copy>
      <Copy>
        {data.ids.length
          ? data.ids.length +
            " potential matches · " +
            (data.allowDownload ? "Export allowed" : "View only")
          : "No matching photos found. You can try again in better light."}
      </Copy>
      <FlatList
        numColumns={3}
        data={data.ids}
        keyExtractor={(id) => id}
        renderItem={({ item, index }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={"Open photo " + (index + 1)}
            onPress={() => {
              select(item);
              Haptics.selectionAsync().catch(() => {});
            }}
            style={{ width: "33.33%", padding: 3, aspectRatio: 1 }}
          >
            <Image
              cachePolicy="none"
              recyclingKey={item}
              source={photoSource(token, item, "thumbnail")}
              style={{ flex: 1, borderRadius: 14, backgroundColor: p.line }}
            />
          </Pressable>
        )}
      />
      <Copy>
        Experimental matches may be incorrect. Respect everyone pictured.
      </Copy>
      <Action label="End session" onPress={exit} />
      {index >= 0 && (
        <Modal
          visible
          animationType="fade"
          onRequestClose={() => select(undefined)}
        >
          <SafeAreaView
            style={{ backgroundColor: "#0B1020", flex: 1, gap: 12 }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 20,
              }}
            >
              <Text style={{ color: "white", fontFamily: "Semi" }}>
                {index + 1} / {data.ids.length}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => select(undefined)}
                style={{ padding: 16 }}
              >
                <Text style={{ color: "#22D3EE", fontFamily: "Semi" }}>
                  Close
                </Text>
              </Pressable>
            </View>
            <FlatList
              key={width}
              horizontal
              pagingEnabled
              data={data.ids}
              initialScrollIndex={index}
              initialNumToRender={1}
              windowSize={3}
              keyExtractor={(id) => id}
              getItemLayout={(_, i) => ({
                length: width,
                offset: i * width,
                index: i,
              })}
              onMomentumScrollEnd={(e) =>
                select(
                  data.ids[Math.round(e.nativeEvent.contentOffset.x / width)],
                )
              }
              renderItem={({ item }) => (
                <Image
                  accessibilityLabel="Matched photo"
                  cachePolicy="none"
                  recyclingKey={item}
                  style={{ width, height: "100%" }}
                  contentFit="contain"
                  source={photoSource(token, item, "view")}
                  onError={() => {
                    select(undefined);
                    refresh((n) => n + 1);
                  }}
                />
              )}
            />
            {data.allowDownload && (
              <View style={{ padding: 16 }}>
                <Action
                  label={busy ? "Preparing…" : "Save or share"}
                  onPress={busy ? undefined : download}
                />
              </View>
            )}
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}
