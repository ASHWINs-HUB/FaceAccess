import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { useSyncExternalStore } from "react";

export const ownerPreview = process.env.EXPO_PUBLIC_OWNER_PREVIEW === "yes";
const baseURL = process.env.EXPO_PUBLIC_API_URL;
export const configured =
  Platform.OS !== "web" &&
  !!baseURL &&
  (/^https:\/\//.test(baseURL) ||
    ((__DEV__ || process.env.EXPO_PUBLIC_LOCAL_PREVIEW === "yes") &&
      /^http:\/\/127\.0\.0\.1:8080\/v1$/.test(baseURL)));
const api = axios.create({ baseURL, timeout: ownerPreview ? 120000 : 10000 });
const key = "faceaccess.owner";
type Session = { ownerId: string; accessToken: string; expiresAt: string };
let current: Session | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function useSession() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
function publish(value: Session | null) {
  clearTimeout(timer);
  current = value;
  if (value)
    timer = setTimeout(
      () => {
        publish(null);
        SecureStore.deleteItemAsync(key).catch(() => {});
      },
      Math.max(0, Date.parse(value.expiresAt) - Date.now()),
    );
  listeners.forEach((fn) => fn());
}
function headers(s: Session) {
  return { headers: { Authorization: "Bearer " + s.accessToken } };
}
export async function restore() {
  if (!configured) return;
  const raw = await SecureStore.getItemAsync(key);
  if (!raw) return;
  const s: Session = JSON.parse(raw);
  if (!(Date.parse(s.expiresAt) > Date.now()))
    return SecureStore.deleteItemAsync(key);
  try {
    const { data } = await api.get("/auth/me", headers(s));
    if (data.ownerId === s.ownerId) publish(s);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401)
      await SecureStore.deleteItemAsync(key);
  }
}
export async function authenticate(
  create: boolean,
  email: string,
  password: string,
) {
  if (!configured) throw Error("Configuration missing");
  const { data } = await api.post<Session>(
    create ? "/auth/register" : "/auth/login",
    { email: email.trim(), password },
  );
  if (
    !data.accessToken ||
    !data.ownerId ||
    !(Date.parse(data.expiresAt) > Date.now())
  )
    throw Error("Invalid session");
  await SecureStore.setItemAsync(key, JSON.stringify(data));
  publish(data);
}
export async function logout() {
  const session = current;
  if (!session) return;
  publish(null);
  const [local, remote] = await Promise.allSettled([
    SecureStore.deleteItemAsync(key),
    api.post("/auth/logout", null, headers(session)),
  ]);
  if (local.status === "rejected" || remote.status === "rejected")
    throw Error("Logout incomplete");
}
