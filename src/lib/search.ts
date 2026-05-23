import { desc, eq, inArray, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { posts, postPublished } from "@/db/schema";
import { markdownToPlainText } from "@/lib/blog";

export type SearchHit = {
  slug: string;
  title: string;
  snippet: string;
  publishedAt: number;
};

const MAX_RESULTS = 30;
const SNIPPET_RADIUS = 60;
/** trigram tokenizer matches on 3-codepoint windows; shorter queries fall back to LIKE. */
const TRIGRAM_MIN = 3;

const countCodepoints = (value: string) => [...value].length;

/** Build a clean, context-windowed snippet around the first match, falling back to the lead. */
function buildSnippet(markdown: string, query: string): string {
  const plain = markdownToPlainText(markdown);
  if (!plain) return "";

  const idx = plain.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) {
    return plain.length > SNIPPET_RADIUS * 2 ? `${plain.slice(0, SNIPPET_RADIUS * 2)}…` : plain;
  }

  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(plain.length, idx + query.length + SNIPPET_RADIUS);
  return `${start > 0 ? "…" : ""}${plain.slice(start, end)}${end < plain.length ? "…" : ""}`;
}

type PostRow = { id: string; slug: string; title: string; publishedAt: number; markdown: string };

const baseSelect = (db: Db) =>
  db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      publishedAt: postPublished.publishedAt,
      markdown: postPublished.markdown,
    })
    .from(posts)
    .innerJoin(postPublished, eq(postPublished.postId, posts.id));

const toHits = (rows: PostRow[], query: string): SearchHit[] =>
  rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    publishedAt: row.publishedAt,
    snippet: buildSnippet(row.markdown, query),
  }));

/**
 * Full-text search over published posts. Uses the FTS5 trigram index for queries of 3+
 * codepoints (substring + case-insensitive, CJK-aware); shorter queries use an escaped LIKE
 * scan since they can't form a trigram. Reads `post_published` only — drafts never surface.
 */
export async function searchPublishedPosts(db: Db, rawQuery: string): Promise<SearchHit[]> {
  const query = rawQuery.trim();
  if (!query) return [];

  if (countCodepoints(query) >= TRIGRAM_MIN) {
    // Wrap as an FTS5 string literal so query punctuation can't break the MATCH syntax.
    const ftsQuery = `"${query.replace(/"/g, '""')}"`;
    const matched = await db.all<{ post_id: string }>(
      sql`SELECT post_id FROM posts_fts WHERE posts_fts MATCH ${ftsQuery} ORDER BY rank LIMIT ${MAX_RESULTS}`,
    );
    const orderedIds = matched.map((m) => m.post_id);
    if (orderedIds.length === 0) return [];

    const rows = (await baseSelect(db).where(inArray(posts.id, orderedIds))) as PostRow[];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = orderedIds
      .map((id) => byId.get(id))
      .filter((row): row is PostRow => Boolean(row));
    return toHits(ordered, query);
  }

  // 1–2 char fallback: escape LIKE wildcards and scan title + body.
  const escaped = query.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const pattern = `%${escaped}%`;
  const rows = (await baseSelect(db)
    .where(
      or(
        sql`${posts.title} LIKE ${pattern} ESCAPE '\\'`,
        sql`${postPublished.markdown} LIKE ${pattern} ESCAPE '\\'`,
      ),
    )
    .orderBy(desc(postPublished.publishedAt))
    .limit(MAX_RESULTS)) as PostRow[];
  return toHits(rows, query);
}
