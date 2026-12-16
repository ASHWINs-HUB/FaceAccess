import {
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react-native";
import Scanner from "../app/scanner";
import { approve } from "../services/viewer";
const mockAsk = jest.fn();
const mockDelete = jest.fn();
const mockBegin = jest.fn();
jest.mock("../services/viewer", () => ({
  ...jest.requireActual("../services/viewer"),
  begin: () => mockBegin(),
}));
jest.mock("expo-router", () => ({
  router: { dismissAll: jest.fn(), replace: jest.fn() },
  useFocusEffect: (callback: () => unknown) =>
    require("react").useEffect(callback, [callback]),
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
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
    useCameraPermissions: () => [null, mockAsk],
    CameraView: React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: async () => ({ uri: "file:///temp.jpg" }),
      }));
      return <View testID="camera" onCameraReady={props.onCameraReady} />;
    }),
  };
});
beforeEach(() => {
  jest.clearAllMocks();
  approve("A".repeat(43));
});
test("denied permission sends no challenge request", async () => {
  mockAsk.mockResolvedValue({ granted: false });
  render(<Scanner />);
  fireEvent.press(screen.getByText("Start camera check"));
  await screen.findByText(/Camera access is required/);
  expect(mockBegin).not.toHaveBeenCalled();
});
test("cancelling after capture deletes the temporary file", async () => {
  mockAsk.mockResolvedValue({ granted: true });
  mockBegin.mockResolvedValue({ direction: "left", challengeId: "test" });
  render(<Scanner />);
  fireEvent.press(screen.getByText("Start camera check"));
  fireEvent(await screen.findByTestId("camera"), "cameraReady");
  fireEvent.press(screen.getByText("Capture step"));
  await waitFor(() => expect(screen.getByText(/Step 2/)).toBeTruthy());
  fireEvent.press(screen.getByText("Cancel"));
  expect(mockDelete).toHaveBeenCalledTimes(1);
});
