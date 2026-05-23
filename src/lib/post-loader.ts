import { cache } from "react";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { posts, postPublished } from "@/db/schema";

export type LoadedPublishedPost = {
  postRow: typeof posts.$inferSelect;
  published: typeof postPublished.$inferSelect;
};

/**
 * Fetch a published post by slug for a single request, deduped across `generateMetadata`
 * and the page render via React `cache()`. Does NOT increment the read count — the page
 * component owns that side effect so metadata resolution stays a pure read.
 */
export const getPublishedPostBySlug = cache(
  async (slug: string): Promise<LoadedPublishedPost | null> => {
    const db = await getDb();
    const postRow = await db.select().from(posts).where(eq(posts.slug, slug)).get();
    if (!postRow) return null;

    const published = await db
      .select()
      .from(postPublished)
      .where(eq(postPublished.postId, postRow.id))
      .get();
    if (!published) return null;

    return { postRow, published };
  },
);
