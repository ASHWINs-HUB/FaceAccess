import { render, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import Welcome from "../app/index";
import Invite from "../app/invite";
import Consent from "../app/consent";
import Register from "../app/register";
import Login from "../app/login";
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);
test("guest and owner routes", () => {
  render(<Welcome />);
  fireEvent.press(screen.getByText("Open an invitation"));
  expect(router.push).toHaveBeenCalledWith("/invite");
  fireEvent.press(screen.getByText("Create an account"));
  expect(router.push).toHaveBeenCalledWith("/register");
});
test("only sample invitation continues", () => {
  render(<Invite />);
  const button = screen.getByRole("button", { name: "Review privacy notice" });
  expect(button).toBeDisabled();
  fireEvent.changeText(screen.getByLabelText("Sample invitation"), "junk");
  expect(button).toBeDisabled();
  fireEvent.press(screen.getByText("Use sample code"));
  fireEvent.press(button);
  expect(router.push).toHaveBeenCalledWith("/consent");
});
test("camera unavailable and exit enabled", () => {
  render(<Consent />);
  expect(screen.getByText("Agree and continue")).toBeDisabled();
  fireEvent.press(screen.getByText("Decline and exit"));
  expect(router.replace).toHaveBeenCalledWith("/");
});
test("account forms cannot submit", () => {
  render(<Register />);
  expect(screen.getByText("Create account")).toBeDisabled();
});
test("login cannot submit", () => {
  render(<Login />);
  expect(screen.getByText("Sign in")).toBeDisabled();
});
