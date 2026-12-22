import matter from "gray-matter";

/**
 * Grok (xAI) cover-image generation.
 *
 * Two-step pipeline, both hosted by xAI:
 *   1. a text model distills the article body into one editorial image prompt
 *      (dumping raw markdown into an image model produces poor results), and
 *   2. `grok-2-image` renders that prompt into a PNG/JPEG.
 *
 * Mirrors the Doubao TTS integration: config is read from the Workers `env`,
 * gated behind an explicit enable flag plus the presence of an API key.
 */

const CHAT_ENDPOINT = "https://api.x.ai/v1/chat/completions";
const IMAGE_ENDPOINT = "https://api.x.ai/v1/images/generations";

/** Cap the article text we send to the prompt-writer to keep token cost predictable. */
const MAX_CONTENT_CHARS = 6000;

/**
 * High-quality system prompt: turns a (Chinese) blog article into ONE English
 * image-generation prompt for a tasteful, on-brand editorial cover.
 */
const COVER_PROMPT_SYSTEM = `You are the art director for "Altria Journal", a personal blog. Your job is to design a cover image that genuinely fits one specific article — its subject, its mood, and its world.

You will be given the body of an article (often in Chinese). Work through it internally before writing:
1. Identify the genre (fiction, technical essay, personal reflection, etc.), the emotional tone (e.g. eerie, tense, melancholic, warm, contemplative, energetic), the setting and era, and 1–3 concrete, evocative visual motifs that actually appear in or strongly symbolize the piece.
2. Choose the art style, color palette, and lighting that best match THAT tone — there is no house style to obey. A horror story should look dark, unsettling, and atmospheric; a tender memoir should feel soft and intimate; a technical essay can be clean, modern, and conceptual; a folk tale can be earthy and painterly. Let the article decide.

Then write ONE single image-generation prompt, in English, for that cover. The prompt must:
- Open with the concrete subject/scene and chosen motifs, grounded in the article, then specify the art style, color palette, lighting, mood, and composition you selected.
- Be vivid and specific enough that the resulting image unmistakably belongs to THIS article, never a generic stock image.
- Use a wide 16:9 landscape composition suitable for a social share banner.
- Contain absolutely NO text, letters, numbers, words, captions, logos, watermarks, or UI elements.
- Avoid distorted close-up human faces; keep any people at mid-distance, turned away, silhouetted, or abstracted.

Output ONLY the final image prompt as a single paragraph. No preamble, no quotes, no labels, no step numbers.`;

/** Appended to the model's prompt: only the universal hard constraints (no text, aspect, quality) —
 *  deliberately NOT a style or color lock, so the article-driven look chosen above can dominate. */
const STYLE_LOCK =
  "Wide 16:9 cinematic composition, high quality, rich coherent detail, intentional lighting. Absolutely no text, no letters, no numbers, no captions, no logos, no watermarks, no signature.";

export type GrokCoverConfig = {
  apiKey: string;
  textModel: string;
  imageModel: string;
};

/** Read Grok cover config from the Workers env; returns null when disabled or unconfigured. */
export function readGrokCoverConfig(env: CloudflareEnv): GrokCoverConfig | null {
  const enabled = (env.GROK_COVER_ENABLED ?? "").toLowerCase();
  if (enabled !== "true" && enabled !== "1") return null;

  const apiKey = env.GROK_API_KEY?.trim();
  if (!apiKey) return null;

  const textModel = env.GROK_TEXT_MODEL?.trim() || "grok-3";
  const imageModel = env.GROK_IMAGE_MODEL?.trim() || "grok-imagine-image-quality";
  return { apiKey, textModel, imageModel };
}

/** Strip frontmatter + markdown noise and truncate, yielding plain prose to feed the prompt-writer. */
export function articleContentForPrompt(markdownWithFrontmatter: string): string {
  // Only parse plain YAML delimiters. Agent input must never select a frontmatter engine.
  const content = /^---\r?\n/.test(markdownWithFrontmatter)
    ? matter(markdownWithFrontmatter).content
    : markdownWithFrontmatter;
  const cleaned = content
    .replace(/```[\s\S]*?```/g, " ") // fenced code blocks
    .replace(/`[^`]*`/g, " ") // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links -> link text
    .replace(/<[^>]+>/g, " ") // raw html
    .replace(/^[\s>#*_~-]+/gm, " ") // leading markdown punctuation
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, MAX_CONTENT_CHARS);
}

type Failure = { ok: false; status: number; message: string };

/** Ask the text model to distill the article into a single on-brand image prompt. */
export async function buildCoverImagePrompt(
  cfg: GrokCoverConfig,
  articleContent: string,
): Promise<{ ok: true; prompt: string } | Failure> {
  let resp: Response;
  try {
    resp = await fetch(CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: cfg.textModel,
        temperature: 0.8,
        max_tokens: 400,
        messages: [
          { role: "system", content: COVER_PROMPT_SYSTEM },
          { role: "user", content: articleContent },
        ],
      }),
    });
  } catch (e) {
    return { ok: false, status: 502, message: `Grok 文本请求失败：${(e as Error).message}` };
  }

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    return { ok: false, status: resp.status, message: `Grok 文本 HTTP ${resp.status}：${txt.slice(0, 200)}` };
  }

  const data = (await resp.json().catch(() => null)) as
    | { choices?: { message?: { content?: string } }[] }
    | null;
  const distilled = data?.choices?.[0]?.message?.content?.trim();
  if (!distilled) {
    return { ok: false, status: 502, message: "Grok 未返回有效的封面提示词" };
  }

  // Keep room for the style lock within typical image-prompt length limits.
  return { ok: true, prompt: `${distilled.slice(0, 900)} ${STYLE_LOCK}` };
}

/** Render a prompt into image bytes via grok-2-image (returns base64, decoded here). */
export async function generateCoverImage(
  cfg: GrokCoverConfig,
  prompt: string,
): Promise<{ ok: true; bytes: Uint8Array; contentType: string; ext: string } | Failure> {
  let resp: Response;
  try {
    resp = await fetch(IMAGE_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: cfg.imageModel,
        prompt,
        n: 1,
        response_format: "b64_json",
      }),
    });
  } catch (e) {
    return { ok: false, status: 502, message: `Grok 生图请求失败：${(e as Error).message}` };
  }

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    return { ok: false, status: resp.status, message: `Grok 生图 HTTP ${resp.status}：${txt.slice(0, 200)}` };
  }

  const data = (await resp.json().catch(() => null)) as
    | { data?: { b64_json?: string }[] }
    | null;
  const b64 = data?.data?.[0]?.b64_json;
  if (!b64) {
    return { ok: false, status: 502, message: "Grok 未返回图片数据" };
  }

  const bytes = base64ToBytes(b64);
  const { ext, contentType } = sniffImageType(bytes);
  return { ok: true, bytes, contentType, ext };
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function sniffImageType(bytes: Uint8Array): { ext: string; contentType: string } {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { ext: "png", contentType: "image/png" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return { ext: "jpg", contentType: "image/jpeg" };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return { ext: "jpg", contentType: "image/jpeg" };
}
