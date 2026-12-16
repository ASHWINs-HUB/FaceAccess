// Expo SDK 54 consumes two pre-upgrade APIs. Remove these adapters once
// Metro accepts image-size 2 and query-string loads the ESM decoder natively.
const fs = require("node:fs");
const path = require("node:path");
function adapt(file, before, after) {
  const source = fs.readFileSync(file, "utf8");
  if (source.includes(after)) return;
  if (!source.includes(before))
    throw Error("Review dependency adapter for " + file);
  fs.writeFileSync(file, source.replace(before, after));
}
adapt(
  require.resolve("query-string"),
  "const decodeComponent = require('decode-uri-component');",
  "const decodeComponent = require('decode-uri-component').default;",
);
adapt(
  path.join(
    path.dirname(require.resolve("metro/package.json")),
    "src/Assets.js",
  ),
  "(0, _imageSize.default)(isImageInput)",
  '(0, _imageSize.default)(typeof isImageInput === "string" ? _fs.default.readFileSync(isImageInput) : isImageInput)',
);
// tar 8 takes an input stream and uses the camel-case onEntry callback.
const expoTar = path.join(path.dirname(require.resolve("@expo/cli/package.json")), "build/src/utils/npm.js");
adapt(expoTar,
  "await pipeline(stream, transformStream, (0, _tar().extract)({",
  "await (0, _tar().extract)({ input: stream.pipe(transformStream),");
adapt(expoTar, "onentry: (0, _createFileTransform", "onEntry: (0, _createFileTransform");
adapt(expoTar, "}, fileList));", "}, fileList);");
