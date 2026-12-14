import { act, renderHook } from "@testing-library/react-native";
import * as store from "expo-secure-store";
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));
const mockApi = { get: jest.fn(), post: jest.fn() };
jest.mock("axios", () => ({ create: () => mockApi, isAxiosError: () => true }));
process.env.EXPO_PUBLIC_API_URL = "https://example.invalid/v1";
const {
  authenticate,
  logout,
  restore,
  useSession,
}: typeof import("../services/session") = require("../services/session");
const sample = {
  ownerId: "owner",
  accessToken: "test",
  expiresAt: new Date(Date.now() + 60000).toISOString(),
};
test("sign in writes SecureStore and logout revokes and clears", async () => {
  const { result } = renderHook(useSession);
  mockApi.post.mockResolvedValue({ data: sample });
  await act(async () => {
    await authenticate(false, "guest@example.com", "sample password");
  });
  expect(result.current).toEqual(sample);
  expect(store.setItemAsync).toHaveBeenCalledWith(
    "faceaccess.owner",
    JSON.stringify(sample),
  );
  await act(async () => {
    await logout();
  });
  expect(result.current).toBeNull();
  expect(store.deleteItemAsync).toHaveBeenCalled();
  expect(mockApi.post).toHaveBeenCalledWith("/auth/logout", null, {
    headers: { Authorization: "Bearer test" },
  });
});
test("restore requires a server-confirmed owner", async () => {
  const { result } = renderHook(useSession);
  jest.mocked(store.getItemAsync).mockResolvedValue(JSON.stringify(sample));
  mockApi.get.mockRejectedValueOnce({ response: { status: 401 } });
  await act(async () => {
    await restore();
  });
  expect(result.current).toBeNull();
  mockApi.get.mockResolvedValue({ data: { ownerId: "owner" } });
  await act(async () => {
    await restore();
  });
  expect(result.current).toEqual(sample);
  await act(async () => {
    await logout();
  });
});
