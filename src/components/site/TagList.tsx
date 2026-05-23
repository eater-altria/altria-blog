import Link from "next/link";

/** Canonical URL for a tag archive page. */
export const tagHref = (tag: string) => `/writing/tags/${encodeURIComponent(tag)}`;

export function TagList({ tags, className }: { tags: string[]; className?: string }) {
  if (tags.length === 0) return null;
  return (
    <div className={["flex flex-wrap gap-2", className].filter(Boolean).join(" ")}>
      {tags.map((tag) => (
        <Link
          key={tag}
          href={tagHref(tag)}
          className="soft-pill px-3 py-1 text-xs font-medium transition hover:border-[var(--accent)]"
        >
          #{tag}
        </Link>
      ))}
    </div>
  );
}
