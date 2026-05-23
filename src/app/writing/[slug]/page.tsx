import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { comments, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/guards";
import { estimateReadingMinutes, extractExcerpt, formatLongDate } from "@/lib/blog";
import { getPublishedPostBySlug } from "@/lib/post-loader";
import { parsePostFrontmatter } from "@/lib/post-meta";
import { absoluteUrl, SITE_AUTHOR, SITE_NAME } from "@/lib/site";
import {
  getArticleEngagementSummary,
  getDisplayedReadCount,
  getPostCommentCount,
  incrementPublishedPostReadCount,
} from "@/lib/post-engagement";
import { markdownToTrustedArticle } from "@/lib/render-post";
import { ArticleTocProgress } from "@/components/post/ArticleTocProgress";
import { ArticleReader } from "@/components/post/ArticleReader";
import { ArticleCommentSection } from "@/components/post/ArticleCommentSection";
import { TagList } from "@/components/site/TagList";
import { Reveal } from "@/components/motion/Reveal";
import { getSkipCommentTurnstileForUser } from "@/lib/comment-turnstile-bypass-rsc";
import { getTurnstileSiteKey } from "@/lib/public-env";
import type { FlatComment } from "@/lib/comment-thread";

type PageProps = { params: Promise<{ slug: string }> };

/** Resolve a possibly site-relative cover into an absolute URL for share metadata. */
const resolveCover = (cover: string) =>
  /^https?:\/\//i.test(cover) ? cover : absoluteUrl(cover.startsWith("/") ? cover : `/${cover}`);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublishedPostBySlug(slug);
  if (!data) return { title: "文章未找到" };

  const { postRow, published } = data;
  const fm = parsePostFrontmatter(published.markdown);
  const description = fm.description ?? extractExcerpt(published.markdown);
  const url = absoluteUrl(`/writing/${slug}`);

  // Share images come from the colocated opengraph-image/twitter-image routes (file-based
  // metadata takes priority over anything set here), so we don't set `images` in this object.
  return {
    title: postRow.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: postRow.title,
      description,
      url,
      siteName: SITE_NAME,
      locale: "zh_CN",
      publishedTime: new Date(published.publishedAt).toISOString(),
      modifiedTime: new Date(published.updatedAt).toISOString(),
      authors: [SITE_AUTHOR],
    },
    twitter: {
      card: "summary_large_image",
      title: postRow.title,
      description,
    },
  };
}

export default async function WritingDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const db = await getDb();

  const data = await getPublishedPostBySlug(slug);
  if (!data) notFound();
  const { postRow, published } = data;

  await incrementPublishedPostReadCount(db, postRow.id);

  const { html, toc } = await markdownToTrustedArticle(published.markdown);
  const fm = parsePostFrontmatter(published.markdown);
  const articleUrl = absoluteUrl(`/writing/${slug}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: postRow.title,
    description: fm.description ?? extractExcerpt(published.markdown),
    url: articleUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    datePublished: new Date(published.publishedAt).toISOString(),
    dateModified: new Date(published.updatedAt).toISOString(),
    author: { "@type": "Person", name: SITE_AUTHOR },
    publisher: { "@type": "Organization", name: SITE_NAME },
    timeRequired: `PT${estimateReadingMinutes(published.markdown)}M`,
    inLanguage: "zh-CN",
    ...(fm.cover ? { image: resolveCover(fm.cover) } : {}),
  };
  const displayedReadCount = getDisplayedReadCount(published.readCount);
  const commentCount = await getPostCommentCount(db, postRow.id);
  const engagementSummary = getArticleEngagementSummary(displayedReadCount, commentCount);

  const commentRows = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      username: users.username,
      avatarUrl: users.avatarUrl,
      parentCommentId: comments.parentCommentId,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(eq(comments.postId, postRow.id))
    .orderBy(asc(comments.createdAt));

  const initialComments: FlatComment[] = commentRows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: r.createdAt,
    username: r.username,
    avatarUrl: r.avatarUrl,
    parentCommentId: r.parentCommentId ?? null,
  }));

  const user = await getCurrentUser();
  const siteKey = await getTurnstileSiteKey();
  const skipCommentTurnstile = user ? await getSkipCommentTurnstileForUser(user.id) : false;

  return (
    <article className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Reveal>
        <Link className="inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--accent)]" href="/writing">
          <span aria-hidden>←</span>
          返回文章归档
        </Link>
      </Reveal>

      <Reveal as="header" className="border-b border-[var(--line-soft)] pb-8">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          <span>Essay</span>
          <span className="h-1 w-1 rounded-full bg-[var(--line-strong)]" />
          <span>{formatLongDate(published.publishedAt)}</span>
        </div>
        <h1 className="mt-5 max-w-4xl text-4xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl">
          {postRow.title}
        </h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm leading-7 text-[var(--muted)]">{engagementSummary}</p>
          <ArticleReader slug={slug} />
        </div>
        <TagList tags={fm.tags} className="mt-5" />
      </Reveal>

      <ArticleTocProgress
        toc={toc}
        proseHtml={html}
        proseClassName={
          "surface-card article-prose max-w-none p-6 sm:p-8 lg:p-10 text-[15px] leading-8 " +
          "[&_a]:text-[var(--accent)] [&_a]:underline [&_a]:underline-offset-4 " +
          "[&_blockquote]:border-l-2 [&_blockquote]:border-[var(--line-strong)] [&_blockquote]:pl-4 [&_blockquote]:italic " +
          "[&_code]:rounded-md [&_code]:bg-[rgba(31,106,93,0.08)] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[0.92em] " +
          "[&_h1]:mt-12 [&_h1]:scroll-mt-28 [&_h1]:text-3xl [&_h2]:mt-10 [&_h2]:scroll-mt-28 [&_h2]:text-2xl " +
          "[&_h3]:mt-8 [&_h3]:scroll-mt-28 [&_h3]:text-xl [&_h4]:mt-6 [&_h4]:scroll-mt-28 " +
          "[&_img]:rounded-2xl [&_img]:border [&_img]:border-[var(--surface-border)] " +
          "[&_li]:leading-8 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-2xl " +
          "[&_pre]:border [&_pre]:border-[var(--surface-border)] [&_pre]:bg-[#1b2331] [&_pre]:p-4 [&_pre]:text-[#f8fafc] " +
          "[&_p]:leading-8 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6"
        }
      >
        <Reveal as="section" className="surface-card w-full p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">评论</h2>
              <p className="mt-2 text-sm leading-7 text-[var(--muted)]">
                {user
                  ? "欢迎留言交流。你的用户名和头像会显示在评论区里。"
                  : "登录后可以发表评论，游客仍然可以完整阅读正文。"}
              </p>
            </div>
            <span className="soft-pill px-3 py-1.5 text-xs font-medium">{commentRows.length} 条留言</span>
          </div>
          <ArticleCommentSection
            slug={slug}
            siteKey={siteKey}
            userLoggedIn={Boolean(user)}
            canDeleteComments={user?.role === "super_admin"}
            skipCommentTurnstile={skipCommentTurnstile}
            initialComments={initialComments}
          />
        </Reveal>
      </ArticleTocProgress>
    </article>
  );
}
