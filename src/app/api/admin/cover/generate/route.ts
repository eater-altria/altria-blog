import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth/guards";
import { buildPublicAssetUrl } from "@/lib/uploads";
import {
  articleContentForPrompt,
  buildCoverImagePrompt,
  generateCoverImage,
  readGrokCoverConfig,
} from "@/lib/cover/grok";

/**
 * Generate an AI cover image for a post from its markdown.
 *
 * Decoupled from any post id so it serves both the new-post and edit-post flows:
 * the client posts the current editor markdown, gets back a stored R2 image URL,
 * and writes it into the draft's `cover` frontmatter. Optional — never auto-run.
 */
export async function POST(req: Request) {
  const staff = await requireStaff();
  if (!staff) {
    return NextResponse.json({ error: "无权限访问" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as { markdown?: string } | null;
  const markdown = body?.markdown;
  if (typeof markdown !== "string" || !markdown.trim()) {
    return NextResponse.json({ error: "缺少文章内容" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const cfg = readGrokCoverConfig(env);
  if (!cfg) {
    return NextResponse.json({ error: "AI 封面生成未启用" }, { status: 503 });
  }
  if (!env.AVATAR_R2) {
    return NextResponse.json({ error: "未配置图片存储桶" }, { status: 500 });
  }

  const content = articleContentForPrompt(markdown);
  if (content.length < 40) {
    return NextResponse.json({ error: "正文内容太短，无法生成封面" }, { status: 400 });
  }

  const promptRes = await buildCoverImagePrompt(cfg, content);
  if (!promptRes.ok) {
    return NextResponse.json({ error: promptRes.message }, { status: promptRes.status });
  }

  const imageRes = await generateCoverImage(cfg, promptRes.prompt);
  if (!imageRes.ok) {
    return NextResponse.json({ error: imageRes.message }, { status: imageRes.status });
  }

  const now = new Date();
  const objectKey =
    `image/cover/${now.getUTCFullYear()}/` +
    `${String(now.getUTCMonth() + 1).padStart(2, "0")}/` +
    `${Date.now()}-${crypto.randomUUID()}.${imageRes.ext}`;

  await env.AVATAR_R2.put(objectKey, imageRes.bytes, {
    httpMetadata: { contentType: imageRes.contentType },
  });

  const imageUrl = buildPublicAssetUrl(env.NEXT_PUBLIC_AVATAR_BASE_URL, objectKey);
  return NextResponse.json({ ok: true, imageUrl, objectKey, prompt: promptRes.prompt });
}
