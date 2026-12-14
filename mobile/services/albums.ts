import axios from "axios";
import type { ImagePickerAsset } from "expo-image-picker";
export type Album = { id: string; title: string; createdAt: string };
export function library(token: string) {
  const baseURL = process.env.EXPO_PUBLIC_API_URL + "/albums";
  const headers = { Authorization: "Bearer " + token };
  const client = axios.create({ baseURL, headers, timeout: 30000 });
  return {
    list: async () => (await client.get<Album[]>("")).data,
    create: async (title: string) =>
      (await client.post<Album>("", { title })).data,
    detail: async (id: string) => (await client.get<Album>("/" + id)).data,
    rename: (id: string, title: string) => client.patch("/" + id, { title }),
    remove: (id: string) => client.delete("/" + id),
    photos: async (id: string) =>
      (await client.get<string[]>("/" + id + "/photos")).data,
    source: (id: string, photo: string) => ({
      uri: baseURL + "/" + id + "/photos/" + photo,
      headers,
    }),
    deletePhoto: (id: string, photo: string) =>
      client.delete("/" + id + "/photos/" + photo),
    invite: async (id: string, allowDownload: boolean) =>
      (
        await client.post<{ link: string }>("/" + id + "/shares", {
          allowDownload,
        })
      ).data.link,
    revoke: (id: string) => client.delete("/" + id + "/shares"),
    upload: (id: string, asset: ImagePickerAsset, faceConsent = false) => {
      const data = new FormData();
      data.append("faceConsent", String(faceConsent));
      data.append("file", {
        uri: asset.uri,
        name: "photo",
        type: asset.mimeType || "application/octet-stream",
      } as unknown as Blob);
      return client.post("/" + id + "/photos", data, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 90000,
      });
    },
  };
}
export async function uploadBatch(
  assets: ImagePickerAsset[],
  send: (asset: ImagePickerAsset) => Promise<unknown>,
  progress: (completed: number) => void,
) {
  const failed: ImagePickerAsset[] = [];
  for (const [index, item] of assets.entries()) {
    try {
      await send(item);
    } catch {
      failed.push(item);
    }
    progress(index + 1);
  }
  return failed;
}
