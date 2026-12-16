import {
  parseInvitation,
  remember,
  approvedInvitation,
  approve,
} from "../services/viewer";
const token = "A".repeat(43);
test("only the expected scheme and 256-bit invitation form are accepted", () => {
  expect(parseInvitation("faceaccess://invite#" + token)).toBe(token);
  for (const invalid of [
    "DEMO",
    "https://example.com/#" + token,
    "faceaccess://invite#abc",
    "faceaccess://invite#" + token + "?x",
  ])
    expect(parseInvitation(invalid)).toBe("");
});
test("opening an invitation cannot bypass consent or inherit an earlier approval", () => {
  remember(token);
  expect(approvedInvitation()).toBe("");
  approve(token);
  expect(approvedInvitation()).toBe(token);
  remember("B".repeat(43));
  expect(approvedInvitation()).toBe("");
  remember("");
});

test("the Expo Router decoder handles percent-encoded link values", () => {
  expect(require("query-string").parse("label=Annual%20Day").label).toBe("Annual Day");
});
