import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db";
import { formatLongDate } from "@/lib/blog";
import { searchPublishedPosts } from "@/lib/search";
import { Reveal } from "@/components/motion/Reveal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "搜索",
  description: "在站内已发布文章中搜索标题与正文。",
  robots: { index: false },
};

type PageProps = { searchParams: Promise<{ q?: string | string[] }> };

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.8" />
      <path d="m20 20-3.4-3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Split text on case-insensitive matches of `query`, wrapping hits in <mark>. Server-rendered, no client JS. */
function highlight(text: string, query: string): ReactNode[] {
  if (!query) return [text];
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const out: ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  while (cursor < text.length) {
    const idx = lower.indexOf(needle, cursor);
    if (idx < 0) {
      out.push(text.slice(cursor));
      break;
    }
    if (idx > cursor) out.push(text.slice(cursor, idx));
    out.push(
      <mark key={key++} className="rounded bg-[rgba(31,106,93,0.16)] px-0.5 text-[var(--foreground)]">
        {text.slice(idx, idx + query.length)}
      </mark>,
    );
    cursor = idx + query.length;
  }
  return out;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const query = (Array.isArray(params.q) ? params.q[0] : params.q ?? "").trim();

  const hits = query ? await searchPublishedPosts(await getDb(), query) : [];

  return (
    <div className="space-y-10">
      <Reveal as="header" className="space-y-4 border-b border-[var(--line-soft)] pb-8">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          Search
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl">
          站内搜索
        </h1>
        <form action="/search" method="get" className="max-w-2xl">
          <div className="input-shell flex items-center gap-3 py-1.5 pl-4 pr-1.5 transition focus-within:border-[var(--line-strong)] focus-within:shadow-[0_0_0_4px_var(--accent-soft)]">
            <SearchIcon className="size-5 shrink-0 text-[var(--muted-strong)]" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="搜索标题或正文…"
              autoFocus
              aria-label="搜索关键字"
              className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-[15px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            <button
              type="submit"
              className="button-primary shrink-0 px-5 py-2.5 text-sm font-medium"
            >
              搜索
            </button>
          </div>
        </form>
      </Reveal>

      {query ? (
        hits.length > 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-[var(--muted)]">
              找到 {hits.length} 篇与「{query}」相关的文章
            </p>
            <div className="space-y-4">
              {hits.map((hit, i) => (
                <Reveal key={hit.slug} delay={i % 3}>
                  <Link
                    href={`/writing/${hit.slug}`}
                    className="surface-card block p-5 transition hover:border-[var(--accent)] sm:p-6"
                  >
                    <div className="flex items-center gap-3 text-xs text-[var(--muted-strong)]">
                      <span>{formatLongDate(hit.publishedAt)}</span>
                    </div>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight text-[var(--foreground)]">
                      {highlight(hit.title, query)}
                    </h2>
                    <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                      {highlight(hit.snippet, query)}
                    </p>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        ) : (
          <Reveal className="surface-card flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              <SearchIcon className="size-7" />
            </span>
            <div className="space-y-1.5">
              <p className="text-base font-medium text-[var(--foreground)]">
                没有找到与「{query}」相关的文章
              </p>
              <p className="mx-auto max-w-md text-sm leading-7 text-[var(--muted)]">
                换个关键词再试试，或者去
                <Link href="/writing" className="story-link mx-1">
                  文章归档
                </Link>
                随便逛逛。
              </p>
            </div>
          </Reveal>
        )
      ) : (
        <Reveal className="surface-card flex flex-col items-center gap-4 px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
            <SearchIcon className="size-7" />
          </span>
          <div className="space-y-1.5">
            <p className="text-base font-medium text-[var(--foreground)]">开始搜索</p>
            <p className="mx-auto max-w-md text-sm leading-7 text-[var(--muted)]">
              输入关键词，匹配已发布文章的标题和正文。支持中文与英文，至少一个字符。
            </p>
          </div>
        </Reveal>
      )}
    </div>
  );
}
