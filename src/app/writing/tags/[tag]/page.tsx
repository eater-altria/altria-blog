import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { listPostsByTag } from "@/lib/tags";
import { PostCard } from "@/components/site/PostCard";
import { Reveal } from "@/components/motion/Reveal";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ tag: string }> };

const decodeTag = (raw: string) => decodeURIComponent(raw).trim();

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const tag = decodeTag((await params).tag);
  return {
    title: `#${tag}`,
    description: `标签「${tag}」下的所有文章。`,
  };
}

export default async function TagArchivePage({ params }: PageProps) {
  const tag = decodeTag((await params).tag);
  const posts = await listPostsByTag(await getDb(), tag);

  return (
    <div className="space-y-10">
      <Reveal as="header" className="space-y-4 border-b border-[var(--line-soft)] pb-8">
        <Link
          href="/writing/tags"
          className="inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--accent)]"
        >
          <span aria-hidden>←</span>
          所有标签
        </Link>
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          Tag
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl">
          #{tag}
        </h1>
        <p className="text-sm leading-7 text-[var(--muted)]">
          {posts.length > 0 ? `共 ${posts.length} 篇文章` : "这个标签下暂时还没有已发布文章。"}
        </p>
      </Reveal>

      {posts.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((post, i) => (
            <Reveal key={post.slug} delay={i % 3}>
              <PostCard post={post} />
            </Reveal>
          ))}
        </div>
      ) : (
        <Reveal className="surface-card p-10 text-center text-sm leading-7 text-[var(--muted)]">
          换个标签试试，或者去
          <Link href="/writing" className="story-link mx-1">
            文章归档
          </Link>
          浏览全部内容。
        </Reveal>
      )}
    </div>
  );
}
