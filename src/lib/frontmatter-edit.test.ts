import assert from "node:assert/strict";
import test from "node:test";
import { upsertFrontmatterField } from "./frontmatter-edit.ts";

const URL = "https://images.altriayu.uk/image/cover/2026/05/x.jpg";

test("inserts cover into an existing frontmatter block", () => {
  const md = `---\ntitle: Hello\nslug: hello\n---\n\nBody text.`;
  const out = upsertFrontmatterField(md, "cover", URL);
  assert.equal(
    out,
    `---\ntitle: Hello\nslug: hello\ncover: "${URL}"\n---\n\nBody text.`,
  );
});

test("replaces an existing cover key in place", () => {
  const md = `---\ntitle: Hello\ncover: "old.jpg"\nslug: hello\n---\nBody.`;
  const out = upsertFrontmatterField(md, "cover", URL);
  assert.equal(
    out,
    `---\ntitle: Hello\ncover: "${URL}"\nslug: hello\n---\nBody.`,
  );
});

test("creates a frontmatter block when none exists", () => {
  const md = `Just body, no frontmatter.`;
  const out = upsertFrontmatterField(md, "cover", URL);
  assert.equal(out, `---\ncover: "${URL}"\n---\n\nJust body, no frontmatter.`);
});

test("creates a block for empty input", () => {
  const out = upsertFrontmatterField("", "cover", URL);
  assert.equal(out, `---\ncover: "${URL}"\n---\n`);
});

test("escapes quotes and backslashes in the value", () => {
  const out = upsertFrontmatterField("---\ntitle: x\n---\n", "cover", 'a"b\\c');
  assert.match(out, /cover: "a\\"b\\\\c"/);
});

test("does not match a key that is only a prefix", () => {
  const md = `---\ncoverage: 100\n---\nBody.`;
  const out = upsertFrontmatterField(md, "cover", URL);
  assert.equal(out, `---\ncoverage: 100\ncover: "${URL}"\n---\nBody.`);
});
