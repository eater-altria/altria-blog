import { desc, eq, inArray } from "drizzle-orm";
import type { Db } from "@/db";
import { posts, postPublished, postTags } from "@/db/schema";
import { contentWithoutFrontmatter } from "@/lib/md-body";

export type PublishedPostCard = {
  slug: string;
  title: string;
  publishedAt: number;
  readCount: number;
  excerpt: string;
  readingMinutes: number;
  tags: string[];
};

/** Raw columns needed to build a card; shared by the homepage/archive and tag listings. */
export type PostCardRow = {
  id: string;
  slug: string;
  title: string;
  publishedAt: number;
  readCount: number;
  markdown: string;
};

export function buildPostCard(row: PostCardRow, tags: string[]): PublishedPostCard {
  return {
    slug: row.slug,
    title: row.title,
    publishedAt: row.publishedAt,
    readCount: row.readCount,
    excerpt: extractExcerpt(row.markdown),
    readingMinutes: estimateReadingMinutes(row.markdown),
    tags,
  };
}

/** Batch-load tags for many posts at once, grouped by post id (avoids an N+1 per card). */
export async function loadTagsByPostIds(db: Db, ids: string[]): Promise<Map<string, string[]>> {
  const grouped = new Map<string, string[]>();
  if (ids.length === 0) return grouped;

  const rows = await db
    .select({ postId: postTags.postId, tag: postTags.tag })
    .from(postTags)
    .where(inArray(postTags.postId, ids))
    .orderBy(postTags.tag);

  for (const row of rows) {
    const list = grouped.get(row.postId);
    if (list) list.push(row.tag);
    else grouped.set(row.postId, [row.tag]);
  }
  return grouped;
}

const MARKDOWN_DECORATION_RE =
  /(```[\s\S]*?```)|(`[^`]*`)|(!?\[[^\]]*\]\([^)]+\))|(^#{1,6}\s+)|(^>\s+)|(^[-*+]\s+)|(^\d+\.\s+)|([*_~>#`])/gm;

const normalizeWhitespace = (value: string) => value.replace(/\s+/g, " ").trim();

/** Strip frontmatter + markdown decoration to whitespace-normalized prose (for excerpts, reading time, search snippets). */
export function markdownToPlainText(markdown: string): string {
  return normalizeWhitespace(
    contentWithoutFrontmatter(markdown).replace(MARKDOWN_DECORATION_RE, " "),
  );
}

export function extractExcerpt(markdown: string, maxLength = 168): string {
  const plain = markdownToPlainText(markdown);

  if (!plain) return "这篇文章还没有摘要，去正文里看看作者这次在想什么。";
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function estimateReadingMinutes(markdown: string): number {
  const plain = markdownToPlainText(markdown);
  if (!plain) return 1;

  const latinWordCount = plain.split(" ").filter(Boolean).length;
  const cjkCount = Array.from(plain).filter((char) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(char)).length;
  const readingUnits = latinWordCount + cjkCount * 0.65;
  return Math.max(1, Math.round(readingUnits / 220));
}

export async function listPublishedPostCards(db: Db): Promise<PublishedPostCard[]> {
  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      publishedAt: postPublished.publishedAt,
      readCount: postPublished.readCount,
      markdown: postPublished.markdown,
    })
    .from(posts)
    .innerJoin(postPublished, eq(postPublished.postId, posts.id))
    .orderBy(desc(postPublished.publishedAt));

  const tagsByPost = await loadTagsByPostIds(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => buildPostCard(row, tagsByPost.get(row.id) ?? []));
}

export function formatLongDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatShortDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
