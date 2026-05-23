import matter from "gray-matter";

/** Optional fields a post author may declare in YAML frontmatter, on top of `title`/`slug`. */
export type PostFrontmatter = {
  /** Overrides the auto-generated excerpt for meta description / OG / Twitter. */
  description?: string;
  /** Absolute or site-relative image URL used as the OG/Twitter share image. */
  cover?: string;
  /** Topic tags. Accepts a YAML list or a comma-separated string; always normalized to a deduped array. */
  tags: string[];
};

/** Coerce a frontmatter `tags` value (list, comma string, or absent) into a trimmed, deduped array. */
export function normalizeTags(value: unknown): string[] {
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  const seen = new Set<string>();
  const tags: string[] = [];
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

/** Parse the optional metadata fields from a post's stored markdown (frontmatter included). */
export function parsePostFrontmatter(markdownWithFrontmatter: string): PostFrontmatter {
  const data = matter(markdownWithFrontmatter).data as Record<string, unknown>;
  const description =
    typeof data.description === "string" && data.description.trim()
      ? data.description.trim()
      : undefined;
  const cover =
    typeof data.cover === "string" && data.cover.trim() ? data.cover.trim() : undefined;
  return { description, cover, tags: normalizeTags(data.tags) };
}
