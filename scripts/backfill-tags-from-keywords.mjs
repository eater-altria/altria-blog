#!/usr/bin/env node
// One-off backfill: copy each post's frontmatter `keywords` into `tags`, then sync the post_tags
// table. Edits BOTH the published snapshot and the draft so a later republish keeps the tags,
// and preserves the original frontmatter verbatim (only appends a `tags:` line).
//
// Usage:
//   node scripts/backfill-tags-from-keywords.mjs                 # dry-run on LOCAL D1
//   node scripts/backfill-tags-from-keywords.mjs --apply         # write to LOCAL D1
//   node scripts/backfill-tags-from-keywords.mjs --remote        # dry-run on REMOTE D1
//   node scripts/backfill-tags-from-keywords.mjs --remote --apply # write to REMOTE (production)
//
// Recommended order: dry-run local -> apply local -> verify -> dry-run remote -> apply remote.

import { execFileSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import matter from "gray-matter";

const DB = "cf-edge-blog-db";
const REMOTE = process.argv.includes("--remote");
const APPLY = process.argv.includes("--apply");
const SCOPE = REMOTE ? "--remote" : "--local";

function wrangler(args) {
  return execFileSync("npx", ["wrangler", "d1", "execute", DB, SCOPE, ...args], {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
}

function query(sql) {
  const parsed = JSON.parse(wrangler(["--json", "--command", sql]));
  return parsed[0]?.results ?? [];
}

// Mirror of normalizeTags() in src/lib/post-meta.ts.
function normalizeTags(value) {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  const seen = new Set();
  const tags = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const tag = entry.trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

const sqlStr = (s) => `'${s.replace(/'/g, "''")}'`;
// JSON.stringify yields a valid YAML double-quoted flow list, e.g. ["乡村", "怪病"].
const yamlList = (tags) => `[${tags.map((t) => JSON.stringify(t)).join(", ")}]`;

// Decide a markdown's effective tags and whether its frontmatter needs a `tags:` line.
// Returns { tags, markdown } where:
//   - tags:     effective tags — existing frontmatter `tags`, else converted from `keywords`
//   - markdown: rewritten text when a `tags:` line must be injected, or null to leave it as-is
// Returns null only when there are no tags at all (no frontmatter tags AND no keywords).
// NOTE: a post that already has frontmatter tags returns { tags, markdown: null } — its
// frontmatter is left untouched, but the caller must still sync those tags into post_tags.
function plan(md) {
  if (typeof md !== "string" || !md.trim()) return null;
  const data = matter(md).data ?? {};

  const existing = normalizeTags(data.tags);
  if (existing.length > 0) return { tags: existing, markdown: null };

  const fromKeywords = normalizeTags(data.keywords);
  if (fromKeywords.length === 0) return null;

  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) {
    return { tags: fromKeywords, markdown: `---\ntags: ${yamlList(fromKeywords)}\n---\n\n${md}` };
  }
  const body = fm[1];
  const rest = md.slice(fm[0].length);
  return { tags: fromKeywords, markdown: `---\n${body}\ntags: ${yamlList(fromKeywords)}\n---${rest}` };
}

function main() {
  console.log(`\n# backfill tags from keywords — ${REMOTE ? "REMOTE" : "LOCAL"} D1 — ${APPLY ? "APPLY" : "DRY-RUN"}\n`);

  const rows = query(
    `SELECT p.id AS id, p.slug AS slug,
            pp.markdown AS pub, pd.markdown AS draft
     FROM posts p
     LEFT JOIN post_published pp ON pp.post_id = p.id
     LEFT JOIN post_drafts pd ON pd.post_id = p.id
     ORDER BY p.created_at`,
  );

  const statements = [];
  let changed = 0;
  let skipped = 0;

  for (const row of rows) {
    const pub = row.pub ? plan(row.pub) : null;
    const draft = row.draft ? plan(row.draft) : null;
    // The index mirrors the PUBLISHED snapshot's effective tags.
    const indexTags = pub?.tags ?? [];

    const ops = [];
    // Frontmatter edits: only when a `tags:` line must be injected (keywords -> tags).
    if (pub?.markdown) ops.push(`UPDATE post_published SET markdown=${sqlStr(pub.markdown)} WHERE post_id=${sqlStr(row.id)};`);
    if (draft?.markdown) ops.push(`UPDATE post_drafts SET markdown=${sqlStr(draft.markdown)} WHERE post_id=${sqlStr(row.id)};`);
    // Table sync: whenever the published post has tags — even if frontmatter already had them.
    if (row.pub && indexTags.length > 0) {
      ops.push(`DELETE FROM post_tags WHERE post_id=${sqlStr(row.id)};`);
      for (const tag of indexTags) {
        ops.push(`INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (${sqlStr(row.id)}, ${sqlStr(tag)});`);
      }
    }

    if (ops.length === 0) {
      skipped += 1;
      console.log(`  · skip     ${row.slug} (no tags or keywords)`);
      continue;
    }

    changed += 1;
    const action = pub?.markdown || draft?.markdown ? "tag+sync" : "sync    ";
    console.log(`  ✎ ${action} ${row.slug} -> ${yamlList(indexTags)}`);
    statements.push(...ops);
  }

  console.log(`\n  ${changed} post(s) to tag, ${skipped} skipped, ${statements.length} SQL statement(s).\n`);

  if (statements.length === 0) {
    console.log("Nothing to do.\n");
    return;
  }

  const sqlPath = join(tmpdir(), `backfill-tags-${Date.now()}.sql`);
  writeFileSync(sqlPath, statements.join("\n") + "\n");

  if (!APPLY) {
    console.log(`Dry-run only. Review the generated SQL:\n  ${sqlPath}\n\nRe-run with --apply to execute.\n`);
    return;
  }

  console.log(`Applying ${statements.length} statement(s) to ${REMOTE ? "REMOTE" : "LOCAL"}…`);
  wrangler(["--file", sqlPath]);
  unlinkSync(sqlPath);
  console.log("Done.\n");
}

main();
