import { library, uploadBatch } from "../services/albums";
test("upload continues after failure and preserves only failed assets for retry", async () => {
  const items = ["a", "b", "c"].map((uri) => ({ uri, width: 10, height: 10 }));
  const progress = jest.fn();
  const send = jest
    .fn()
    .mockResolvedValueOnce({})
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce({});
  expect(await uploadBatch(items, send, progress)).toEqual([items[1]]);
  expect(progress.mock.calls).toEqual([[1], [2], [3]]);
});
test("owner management has no image source", () => {
  expect(library("private-token")).not.toHaveProperty("source");
});
test("face indexing requires explicit opt-in on each upload", async () => {
  const axios = require("axios").default;
  const post = jest.fn().mockResolvedValue({ data: { status: "STORED" } });
  const mock = jest.spyOn(axios, "create").mockReturnValue({ post });
  const append = jest.spyOn(FormData.prototype, "append");
  try {
    const api = library("test");
    const asset = { uri: "file:///sample.jpg", width: 32, height: 32 };
    await api.upload("album", asset);
    expect(append).toHaveBeenCalledWith("faceConsent", "false");
    append.mockClear();
    await api.upload("album", asset, true);
    expect(append).toHaveBeenCalledWith("faceConsent", "true");
    expect(post).toHaveBeenCalledTimes(2);
  } finally {
    append.mockRestore();
    mock.mockRestore();
  }
});
