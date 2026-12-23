import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react-native";
import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Album from "../app/album";
import { pending } from "../services/viewer";
import { router } from "expo-router";

const mockUpload = jest.fn();
const mockDelete = jest.fn();
const mockScan = jest.fn();
jest.mock("../services/session", () => ({
  useSession: () => ({ ownerId: "owner", accessToken: "token" }),
}));
jest.mock("../services/notifications", () => ({
  notificationTarget: async () => "",
}));
jest.mock("../services/albums", () => ({
  ...jest.requireActual("../services/albums"),
  library: () => ({
    detail: async () => ({ title: "Party" }),
    photos: async () => ["locked-id"],
    upload: mockUpload,
    scan: mockScan,
  }),
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: "a".repeat(24) }),
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native-qrcode-svg", () => () => null);
jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-file-system", () => ({
  File: class {
    exists = true;
    delete() {
      mockDelete();
    }
  },
}));
jest.mock("expo-camera", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    useCameraPermissions: () => [{ granted: true }],
    CameraView: React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: async () => ({
          uri: "file:///capture.jpg",
          width: 450,
          height: 800,
        }),
      }));
      return <View testID="camera" onCameraReady={props.onCameraReady} />;
    }),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })
      }
    >
      <Album />
    </QueryClientProvider>,
  );
});
afterEach(() => jest.restoreAllMocks());
test("owner scan opens consent and carries only the challenge secret", async () => {
  mockScan.mockResolvedValueOnce("temporary");
  await screen.findByText(/1 of 100/);
  fireEvent.press(screen.getByText("Scan to see my photos"));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/consent"));
  expect(pending()).toBe("temporary");
  expect(screen.queryByText("locked-id")).toBeNull();
});
test.each(["INDEXED", "NO_FACES", "FAILED"])(
  "capture cleanup for %s",
  async (status) => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    if (status === "FAILED") mockUpload.mockRejectedValueOnce(new Error());
    else mockUpload.mockResolvedValueOnce({ data: { status } });
    fireEvent.press(await screen.findByText("Take a photo"));
    expect(screen.queryByTestId("camera")).toBeNull();
    await act(async () => {
      alert.mock.calls[0][2]?.[1].onPress?.();
    });
    fireEvent(await screen.findByTestId("camera"), "cameraReady");
    fireEvent.press(screen.getByText("Capture and protect"));
    await waitFor(() => expect(mockDelete).toHaveBeenCalledTimes(1));
    expect(mockUpload).toHaveBeenCalledWith(
      "a".repeat(24),
      expect.objectContaining({ uri: "file:///capture.jpg" }),
      true,
      "",
    );
    expect(
      screen.getByText(
        status === "INDEXED"
          ? /1 saved/
          : status === "NO_FACES"
            ? /1 skipped/
            : /retake photo/,
      ),
    ).toBeTruthy();
  },
);
