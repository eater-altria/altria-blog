import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { listPublishedTagCounts } from "@/lib/tags";
import { tagHref } from "@/components/site/TagList";
import { Reveal } from "@/components/motion/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "标签",
  description: "按主题浏览站内已发布文章。",
};

export default async function TagIndexPage() {
  const tags = await listPublishedTagCounts(await getDb());

  return (
    <div className="space-y-10">
      <Reveal as="header" className="space-y-4 border-b border-[var(--line-soft)] pb-8">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          Tags
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl">
          按主题浏览
        </h1>
        <p className="max-w-2xl text-base leading-8 text-[var(--muted)]">
          每篇文章在 frontmatter 里声明的标签都会汇总到这里，点进任意标签查看相关文章。
        </p>
      </Reveal>

      {tags.length > 0 ? (
        <Reveal className="flex flex-wrap gap-3">
          {tags.map((entry) => (
            <Link
              key={entry.tag}
              href={tagHref(entry.tag)}
              className="soft-pill px-4 py-2 text-sm font-medium transition hover:border-[var(--accent)]"
            >
              #{entry.tag}
              <span className="text-[var(--muted-strong)]">{entry.count}</span>
            </Link>
          ))}
        </Reveal>
      ) : (
        <Reveal className="surface-card p-10 text-center text-sm leading-7 text-[var(--muted)]">
          还没有任何标签。在文章 frontmatter 里写上 <code>tags: [话题]</code> 并发布后，这里就会出现。
        </Reveal>
      )}
    </div>
  );
}
