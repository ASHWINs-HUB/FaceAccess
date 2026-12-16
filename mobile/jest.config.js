const expo = require("jest-expo/jest-preset");
module.exports = {
  preset: "jest-expo",
  transformIgnorePatterns: expo.transformIgnorePatterns.map((pattern) =>
    pattern.replace("(?!(.pnpm|", "(?!(decode-uri-component|.pnpm|"),
  ),
};
