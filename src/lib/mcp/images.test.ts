import assert from "node:assert/strict";
import test from "node:test";
import { decodeUpload, validCover } from "./images.ts";

const gif = "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

test("upload detects supported signatures and preserves the exact bytes", async () => {
  for (const [type, bytes] of [
    ["image/gif", Buffer.from(gif, "base64")],
    ["image/png", Buffer.from("89504e470d0a1a0a", "hex")],
    ["image/jpeg", Buffer.from("ffd8ffe0", "hex")],
    ["image/webp", Buffer.from("RIFF1234WEBP")],
  ] as const) {
    const file = decodeUpload(bytes.toString("base64"), bytes.length);
    assert.ok(file);
    assert.equal(file.type, type);
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes);
  }
});

test("upload rejects unsupported, malformed and oversized payloads", () => {
  for (const input of ["", gif + "!!!!", gif.slice(0, -1), "data:image/gif;base64," + gif,
    Buffer.from("<svg/>").toString("base64"), Buffer.from("RIFF1234WAVE").toString("base64")]) {
    assert.equal(decodeUpload(input, 1024), null);
  }
  assert.equal(decodeUpload(gif, Buffer.from(gif, "base64").length - 1), null);
});

test("cover accepts public HTTP URLs and site paths only", () => {
  for (const input of ["https://images.example/a.png?width=600&v=2", "/封面.jpg", "http://localhost/a"]) {
    assert.equal(validCover(input), true);
  }
  for (const input of ["data:image/png;base64,AA==", "//host/img", "/\\host", "file:///tmp/a", "https://",
    "javascript:alert(1)", "https://secret@example.org/a", "/a\ntags: bad"]) {
    assert.equal(validCover(input), false);
  }
});
