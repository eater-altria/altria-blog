import { getPublishedPostBySlug } from "@/lib/post-loader";
import { OG_CONTENT_TYPE, OG_SIZE, renderArticleOgImage } from "@/lib/og-image";
import { SITE_NAME } from "@/lib/site";

export const alt = "文章分享卡片";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublishedPostBySlug(slug);
  return renderArticleOgImage(data?.postRow.title ?? SITE_NAME);
}
