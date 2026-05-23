#!/usr/bin/env node
// Apply a curated slug -> tags mapping with REPLACE semantics: overwrite each post's
// frontmatter `tags` (surgically, preserving the rest of the frontmatter) in both the
// published snapshot and the draft, then rebuild post_tags. Use this to refine tags,
// unlike backfill-tags-from-keywords.mjs which only appends when tags are absent.
//
// Usage:
//   node scripts/retag-from-map.mjs --map <file.json>                  # dry-run LOCAL
//   node scripts/retag-from-map.mjs --map <file.json> --apply          # write LOCAL
//   node scripts/retag-from-map.mjs --map <file.json> --remote         # dry-run REMOTE
//   node scripts/retag-from-map.mjs --map <file.json> --remote --apply # write REMOTE (prod)

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DB = "cf-edge-blog-db";
const REMOTE = process.argv.includes("--remote");
const APPLY = process.argv.includes("--apply");
const SCOPE = REMOTE ? "--remote" : "--local";
const mapIdx = process.argv.indexOf("--map");
const mapPath = mapIdx >= 0 ? process.argv[mapIdx + 1] : null;
if (!mapPath) {
  console.error("Missing --map <file.json>");
  process.exit(1);
}

const wrangler = (args) =>
  execFileSync("npx", ["wrangler", "d1", "execute", DB, SCOPE, ...args], {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
const query = (sql) => JSON.parse(wrangler(["--json", "--command", sql]))[0]?.results ?? [];

const sqlStr = (s) => `'${s.replace(/'/g, "''")}'`;
const yamlList = (tags) => `[${tags.map((t) => JSON.stringify(t)).join(", ")}]`;

// Replace the frontmatter `tags` (any style — inline flow or block list) with `newTags`,
// leaving every other frontmatter key byte-for-byte intact. Creates frontmatter if absent.
function setTags(md, newTags) {
  const list = yamlList(newTags);
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return `---\ntags: ${list}\n---\n\n${md}`;

  const lines = fm[1].split(/\r?\n/);
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^tags\s*:/.test(lines[i])) {
      const inline = /^tags\s*:\s*\S/.test(lines[i]);
      if (!inline) {
        // block style — drop the indented child list items that follow
        while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) i++;
      }
      continue;
    }
    kept.push(lines[i]);
  }
  const body = kept.join("\n").replace(/\n+$/, "");
  return `---\n${body}\ntags: ${list}\n---${md.slice(fm[0].length)}`;
}

function main() {
  const map = JSON.parse(readFileSync(mapPath, "utf8"));
  const slugs = Object.keys(map);
  console.log(`\n# retag from map — ${REMOTE ? "REMOTE" : "LOCAL"} — ${APPLY ? "APPLY" : "DRY-RUN"} — ${slugs.length} slug(s)\n`);

  const inList = slugs.map((s) => sqlStr(s)).join(", ");
  const rows = query(
    `SELECT p.id AS id, p.slug AS slug, pp.markdown AS pub, pd.markdown AS draft
     FROM posts p
     LEFT JOIN post_published pp ON pp.post_id = p.id
     LEFT JOIN post_drafts pd ON pd.post_id = p.id
     WHERE p.slug IN (${inList})`,
  );
  const bySlug = new Map(rows.map((r) => [r.slug, r]));

  const statements = [];
  for (const slug of slugs) {
    const row = bySlug.get(slug);
    if (!row) {
      console.log(`  ⚠ missing  ${slug} (no such post — skipped)`);
      continue;
    }
    const tags = map[slug];
    console.log(`  ✎ ${slug} -> ${yamlList(tags)}`);

    if (row.pub) statements.push(`UPDATE post_published SET markdown=${sqlStr(setTags(row.pub, tags))} WHERE post_id=${sqlStr(row.id)};`);
    if (row.draft) statements.push(`UPDATE post_drafts SET markdown=${sqlStr(setTags(row.draft, tags))} WHERE post_id=${sqlStr(row.id)};`);
    statements.push(`DELETE FROM post_tags WHERE post_id=${sqlStr(row.id)};`);
    for (const tag of tags) {
      statements.push(`INSERT OR IGNORE INTO post_tags (post_id, tag) VALUES (${sqlStr(row.id)}, ${sqlStr(tag)});`);
    }
  }

  console.log(`\n  ${statements.length} SQL statement(s).\n`);
  if (statements.length === 0) return;

  const sqlPath = join(tmpdir(), `retag-${Date.now()}.sql`);
  writeFileSync(sqlPath, statements.join("\n") + "\n");
  if (!APPLY) {
    console.log(`Dry-run only. Generated SQL:\n  ${sqlPath}\n\nRe-run with --apply to execute.\n`);
    return;
  }
  console.log(`Applying to ${REMOTE ? "REMOTE" : "LOCAL"}…`);
  wrangler(["--file", sqlPath]);
  unlinkSync(sqlPath);
  console.log("Done.\n");
}

main();
