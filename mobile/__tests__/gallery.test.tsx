import { render, screen, fireEvent } from "@testing-library/react-native";
import Gallery from "../features/Gallery";
import { gallery, photoSource } from "../services/viewer";
jest.mock("../services/viewer", () => ({
  ...jest.requireActual("../services/viewer"),
  gallery: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-image", () => ({ Image: require("react-native").Image }));
jest.mock("expo-haptics", () => ({ selectionAsync: async () => {} }));
test.each([false, true])(
  "show export only when policy allows it (%s)",
  async (allowDownload) => {
    jest.mocked(gallery).mockResolvedValue({ ids: ["one"], allowDownload });
    render(<Gallery token="test" exit={jest.fn()} />);
    fireEvent.press(await screen.findByLabelText("Open photo 1"));
    expect(Boolean(screen.queryByText("Save or share"))).toBe(allowDownload);
    fireEvent.press(screen.getByText("Close"));
  },
);
test("empty session discloses no album contents", async () => {
  jest.mocked(gallery).mockResolvedValue({ ids: [], allowDownload: false });
  const exit = jest.fn();
  render(<Gallery token="test" exit={exit} />);
  await screen.findByText(/No matching photos/);
  fireEvent.press(screen.getByText("End session"));
  expect(exit).toHaveBeenCalled();
});
test("viewer token never enters image URL", () => {
  const source = photoSource("secret", "x", "thumbnail");
  expect(source.uri).not.toContain("secret");
  expect(source.headers["X-Viewer-Token"]).toBe("secret");
});
