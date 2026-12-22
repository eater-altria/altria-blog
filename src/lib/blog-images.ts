import { getCloudflareContext } from "@opennextjs/cloudflare";
import { articleContentForPrompt, buildCoverImagePrompt, generateCoverImage, readGrokCoverConfig } from "@/lib/cover/grok";
import { buildPublicAssetUrl, getImageExtension, validateBlogImageFile } from "@/lib/uploads";

type Failure = { ok: false; status: number; message: string };

async function storeImage(
  env: CloudflareEnv,
  folder: "blog" | "cover",
  bytes: ArrayBuffer | Uint8Array,
  contentType: string,
  extension: string,
) {
  const now = new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const objectKey = `image/${folder}/${now.getUTCFullYear()}/${month}/${now.getTime()}-${crypto.randomUUID()}.${extension}`;
  await env.AVATAR_R2.put(objectKey, bytes, { httpMetadata: { contentType } });
  return { imageUrl: buildPublicAssetUrl(env.NEXT_PUBLIC_AVATAR_BASE_URL, objectKey), objectKey };
}

type StoredImage = Awaited<ReturnType<typeof storeImage>>;

export async function uploadBlogImage(image: File): Promise<Failure | (StoredImage & { ok: true; markdown: string })> {
  const error = validateBlogImageFile(image);
  if (error) return { ok: false, status: 400, message: error };
  const extension = getImageExtension(image.type);
  if (!extension) return { ok: false, status: 400, message: "无法识别图片格式" };
  const { env } = await getCloudflareContext({ async: true });
  if (!env.AVATAR_R2) return { ok: false, status: 500, message: "未配置图片存储桶" };
  const stored = await storeImage(env, "blog", await image.arrayBuffer(), image.type, extension);
  return { ok: true, ...stored, markdown: `![](${stored.imageUrl})` };
}

export async function generateBlogCover(markdown: string): Promise<Failure | (StoredImage & { ok: true; prompt: string })> {
  const { env } = await getCloudflareContext({ async: true });
  const cfg = readGrokCoverConfig(env);
  if (!cfg) return { ok: false, status: 503, message: "AI 封面生成未启用" };
  if (!env.AVATAR_R2) return { ok: false, status: 500, message: "未配置图片存储桶" };

  const content = articleContentForPrompt(markdown);
  if (content.length < 40) return { ok: false, status: 400, message: "正文内容太短，无法生成封面" };
  const prompt = await buildCoverImagePrompt(cfg, content);
  if (!prompt.ok) return prompt;
  const image = await generateCoverImage(cfg, prompt.prompt);
  if (!image.ok) return image;
  const stored = await storeImage(env, "cover", image.bytes, image.contentType, image.ext);
  return { ok: true, ...stored, prompt: prompt.prompt };
}
