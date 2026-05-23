import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { postPublished, postTags, posts } from "@/db/schema";
import {
  buildPostCard,
  loadTagsByPostIds,
  type PostCardRow,
  type PublishedPostCard,
} from "@/lib/blog";

export type TagCount = { tag: string; count: number };

/** All tags carried by currently-published posts, with their post counts (busiest first). */
export async function listPublishedTagCounts(db: Db): Promise<TagCount[]> {
  const rows = await db
    .select({ tag: postTags.tag, count: sql<number>`count(*)` })
    .from(postTags)
    .innerJoin(postPublished, eq(postPublished.postId, postTags.postId))
    .groupBy(postTags.tag)
    .orderBy(desc(sql`count(*)`), postTags.tag);

  return rows.map((row) => ({ tag: row.tag, count: Number(row.count) }));
}

/** Published post cards carrying a given tag, newest first. */
export async function listPostsByTag(db: Db, tag: string): Promise<PublishedPostCard[]> {
  const rows = (await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      publishedAt: postPublished.publishedAt,
      readCount: postPublished.readCount,
      markdown: postPublished.markdown,
    })
    .from(postTags)
    .innerJoin(posts, eq(posts.id, postTags.postId))
    .innerJoin(postPublished, eq(postPublished.postId, postTags.postId))
    .where(eq(postTags.tag, tag))
    .orderBy(desc(postPublished.publishedAt))) as PostCardRow[];

  const tagsByPost = await loadTagsByPostIds(
    db,
    rows.map((row) => row.id),
  );
  return rows.map((row) => buildPostCard(row, tagsByPost.get(row.id) ?? []));
}
