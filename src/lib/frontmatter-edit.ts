/**
 * Insert or replace a single scalar field in a markdown document's YAML frontmatter.
 *
 * Admin-only editor tooling (e.g. writing an AI-generated `cover` URL back into the draft).
 * Handles the common cases — existing block / no block / existing key — without pulling a
 * YAML serializer into the client bundle. The value is always emitted as a double-quoted
 * scalar so URLs (which contain `:` and `/`) stay valid.
 */
export function upsertFrontmatterField(markdown: string, key: string, value: string): string {
  const quoted = `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  const line = `${key}: ${quoted}`;
  const fmMatch = markdown.match(/^(---\r?\n)([\s\S]*?)(\r?\n---\r?\n?)/);

  if (!fmMatch) {
    const gap = markdown === "" || markdown.startsWith("\n") ? "" : "\n";
    return `---\n${line}\n---\n${gap}${markdown}`;
  }

  const [whole, open, body, close] = fmMatch;
  const keyLine = new RegExp(`^${escapeRegExp(key)}[ \\t]*:.*$`, "m");
  const nextBody = keyLine.test(body)
    ? body.replace(keyLine, line)
    : `${body}${body.endsWith("\n") || body === "" ? "" : "\n"}${line}`;

  return `${open}${nextBody}${close}${markdown.slice(whole.length)}`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
