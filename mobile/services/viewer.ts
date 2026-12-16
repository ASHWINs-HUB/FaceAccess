import axios from "axios";
export type Challenge = {
  challengeId: string;
  direction: "left" | "right";
  expiresAt: string;
};
export type Result = { token: string; expiresAt: string; matchedCount: number };
let invitation = "";
let approved = "";
export function approve(value: string) {
  approved = value;
}
export function approvedInvitation() {
  return approved;
}
export function parseInvitation(input: string) {
  return /^faceaccess:\/\/invite#([\w-]{43})$/.exec(input.trim())?.[1] ?? "";
}
export function remember(value: string) {
  invitation = value;
  approved = "";
}
export function pending() {
  return invitation;
}
const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 25000,
});
export async function begin(secret: string) {
  return (
    await api.post<Challenge>("/viewer/challenges", {
      secret,
      consentVersion: "research-v1",
    })
  ).data;
}
export async function verify(
  challenge: Challenge,
  paths: string[],
  signal: AbortSignal,
) {
  const body = new FormData();
  body.append("challengeId", challenge.challengeId);
  paths.forEach((uri) =>
    body.append("frames", {
      uri,
      name: "frame.jpg",
      type: "image/jpeg",
    } as unknown as Blob),
  );
  return (
    await api.post<Result>("/viewer/verify", body, {
      signal,
      headers: { "Content-Type": "multipart/form-data" },
    })
  ).data;
}
export function end(token: string) {
  return api.delete("/viewer/session", {
    headers: { "X-Viewer-Token": token },
  });
}

export type GalleryData = { ids: string[]; allowDownload: boolean };
export async function gallery(token: string, signal?: AbortSignal) {
  return (
    await api.get<GalleryData>("/viewer/photos", {
      headers: { "X-Viewer-Token": token },
      signal,
    })
  ).data;
}
export function photoSource(
  token: string,
  id: string,
  mode: "thumbnail" | "view" | "download",
) {
  return {
    uri:
      process.env.EXPO_PUBLIC_API_URL +
      "/viewer/photos/" +
      encodeURIComponent(id) +
      "/" +
      mode,
    headers: { "X-Viewer-Token": token },
  };
}
