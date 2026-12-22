import { and, desc, eq, sql } from "drizzle-orm";
import { Marked } from "marked";
import type { Db } from "@/db";
import { comments, mcpWriteLimits, postDrafts, postPublished, posts, postTags, users } from "@/db/schema";
import { normalizeTags } from "@/lib/post-meta";
import { isValidSlug } from "@/lib/slug";
import { generateBlogCover, uploadBlogImage } from "@/lib/blog-images";
import { BLOG_IMAGE_MAX_BYTES } from "@/lib/uploads";
import { decodeUpload, validCover } from "./images";
import type { Principal } from "./tokens";

import { ToolError } from "./protocol";

type Args = Record<string, unknown>;
type Field = { type: "string"; maxLength: number } | { type: "integer"; minimum: number; maximum: number }
  | { type: "array"; items: { type: "string"; maxLength: number }; maxItems: number };
type Tool = {
  name: string;
  description: string;
  properties: Record<string, Field>;
  required: string[];
  write?: boolean;
  external?: boolean;
  run: (args: Args) => Promise<unknown>;
};

const markdownField: Field = { type: "string", maxLength: 100000 };
const slug: Field = { type: "string", maxLength: 200 };
const page: Record<string, Field> = {
  offset: { type: "integer", minimum: 0, maximum: 1000000 },
  limit: { type: "integer", minimum: 1, maximum: 50 },
};

function validate(tool: Tool, args: Args) {
  if (tool.required.some(key => !Object.hasOwn(args, key))) throw new ToolError("缺少必填参数");
  for (const [key, value] of Object.entries(args)) {
    if (!Object.hasOwn(tool.properties, key)) throw new ToolError("存在未知参数");
    const field = tool.properties[key];
    if (field.type === "string" && typeof value === "string" && value.trim() && value.length <= field.maxLength) continue;
    if (field.type === "integer" && typeof value === "number" && Number.isInteger(value) &&
        value >= field.minimum && value <= field.maximum) continue;
    if (field.type === "array" && Array.isArray(value) && value.length <= field.maxItems &&
        value.every(t => typeof t === "string" && t.trim() && t.length <= field.items.maxLength)) continue;
    throw new ToolError("参数格式或长度不正确");
  }
}

async function reserveWrite(db: Db, userId: string) {
  const windowStart = Math.floor(Date.now() / 60000);
  const { writes, windowStart: previous } = mcpWriteLimits;
  const result = await db.insert(mcpWriteLimits).values({ userId, windowStart, writes: 1 })
    .onConflictDoUpdate({
      target: mcpWriteLimits.userId,
      set: { windowStart, writes: sql`case when ${previous} = ${windowStart} then ${writes} + 1 else 1 end` },
      setWhere: sql`${previous} <> ${windowStart} or ${writes} < 5`,
    }).returning().get();
  if (!result) throw new ToolError("每个账号每分钟最多写入 5 次，请稍后重试");
}

function checkMarkdown(body: string) {
  const md = new Marked({ gfm: true });
  md.walkTokens(md.lexer(body), token => {
    if (token.type === "html") throw new ToolError("正文不支持原始 HTML");
    if ((token.type === "link" || token.type === "image") && !/^(https?:\/\/|\/|#)/i.test(token.href)) {
      throw new ToolError("链接和图片请使用 HTTP(S)、站内路径或锚点");
    }
  });
}

export function createTools(db: Db, user: Principal) {
  const published = async (key: string) => {
    const row = await db.select({ id: posts.id, title: posts.title, slug: posts.slug,
      markdown: postPublished.markdown, publishedAt: postPublished.publishedAt })
      .from(posts).innerJoin(postPublished, eq(posts.id, postPublished.postId))
      .where(eq(posts.slug, key)).get();
    if (!row) throw new ToolError("未找到已发布的文章");
    return row;
  };

  const tools: Tool[] = [
    {
      name: "list_posts", description: "按发布时间倒序列出公开文章，默认返回 20 篇",
      properties: page, required: [],
      run: async ({ limit = 20, offset = 0 }) => db.select({
        title: posts.title, slug: posts.slug, publishedAt: postPublished.publishedAt,
      }).from(posts).innerJoin(postPublished, eq(posts.id, postPublished.postId))
        .orderBy(desc(postPublished.publishedAt), posts.id).limit(Number(limit)).offset(Number(offset)).all(),
    },
    {
      name: "read_post", description: "按 slug 获取已发布的 Markdown 正文和元数据",
      properties: { slug }, required: ["slug"],
      run: async args => published(String(args.slug)),
    },
    {
      name: "list_comments", description: "查看文章的评论和回复，按时间倒序，默认返回 20 条",
      properties: { slug, ...page }, required: ["slug"],
      run: async ({ slug, limit = 20, offset = 0 }) => {
        const post = await published(String(slug));
        return db.select({ id: comments.id, body: comments.body, parentCommentId: comments.parentCommentId,
          username: users.username, createdAt: comments.createdAt })
          .from(comments).innerJoin(users, eq(users.id, comments.userId))
          .where(eq(comments.postId, post.id)).orderBy(desc(comments.createdAt), comments.id)
          .limit(Number(limit)).offset(Number(offset)).all();
      },
    },
  ];
  if (user.canComment) tools.push({
    name: "post_comment", description: "以令牌所有者身份公开评论，传 parentCommentId 可回复同一篇文章的评论",
    write: true, properties: { slug, body: { type: "string", maxLength: 5000 },
      parentCommentId: { type: "string", maxLength: 100 } }, required: ["slug", "body"],
    run: async args => {
      const post = await published(String(args.slug));
      const parentCommentId = typeof args.parentCommentId === "string" ? args.parentCommentId : null;
      if (parentCommentId && !await db.select({ id: comments.id }).from(comments)
        .where(and(eq(comments.id, parentCommentId), eq(comments.postId, post.id))).get()) {
        throw new ToolError("未在该文章中找到要回复的评论");
      }
      await reserveWrite(db, user.userId);
      const id = crypto.randomUUID();
      await db.insert(comments).values({ id, userId: user.userId, postId: post.id,
        parentCommentId, body: String(args.body).trim(), createdAt: Date.now() });
      return { id, slug: post.slug };
    },
  });
  if (user.canPublish) tools.push({
    name: "upload_image",
    description: "上传一张 PNG、JPEG、WebP 或 GIF 到公开图床（最多 10 MB）。base64 传标准 Base64 字符串，不含 data: 前缀。返回 imageUrl 和 markdown。",
    write: true,
    properties: { base64: { type: "string", maxLength: 4 * Math.ceil(BLOG_IMAGE_MAX_BYTES / 3) } },
    required: ["base64"],
    run: async args => {
      const file = decodeUpload(String(args.base64), BLOG_IMAGE_MAX_BYTES);
      if (!file) throw new ToolError("请提供有效的 PNG、JPEG、WebP 或 GIF 的 Base64 编码，图片不能超过 10 MB");
      await reserveWrite(db, user.userId);
      const result = await uploadBlogImage(file);
      if (!result.ok) throw new ToolError(result.message);
      return { imageUrl: result.imageUrl, markdown: result.markdown };
    },
  }, {
    name: "generate_cover",
    description: "将文章内容发送给 Grok 生成封面并公开存储，可能产生费用。正文至少 40 个字符。将返回的 imageUrl 传给 publish_post 的 cover。",
    write: true,
    external: true,
    properties: { markdown: markdownField },
    required: ["markdown"],
    run: async args => {
      await reserveWrite(db, user.userId);
      const result = await generateBlogCover(String(args.markdown));
      if (!result.ok) {
        throw new ToolError(result.message.startsWith("Grok") ? "Grok 生成封面失败，请稍后重试" : result.message);
      }
      return { imageUrl: result.imageUrl };
    },
  }, {
    name: "publish_post", description: "新建并立即公开发布文章，不覆盖已有内容。slug 使用小写字母、数字和连字符，markdown 仅填正文，禁用原始 HTML。可选 cover 填写图片 URL 或站内绝对路径",
    write: true, properties: { slug, title: { type: "string", maxLength: 200 },
      markdown: markdownField, cover: { type: "string", maxLength: 2048 },
      tags: { type: "array", maxItems: 20, items: { type: "string", maxLength: 50 } } },
    required: ["slug", "title", "markdown"],
    run: async args => {
      const slug = String(args.slug);
      if (!isValidSlug(slug) || slug === "tags") throw new ToolError("文章路径无效");
      if (await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).get()) {
        throw new ToolError("该路径已被占用，请先确认文章是否已发布");
      }
      const title = String(args.title).trim();
      const tags = normalizeTags(args.tags);
      const body = String(args.markdown).trim();
      checkMarkdown(body);
      const cover = typeof args.cover === "string" ? args.cover.trim() : undefined;
      if (cover && !validCover(cover)) throw new ToolError("封面请使用 HTTP(S) 图片地址或站内绝对路径");
      const markdown = [
        "---",
        "title: " + JSON.stringify(title),
        "slug: " + JSON.stringify(slug),
        "tags: " + JSON.stringify(tags),
        ...(cover ? ["cover: " + JSON.stringify(cover)] : []),
        "---", "", body,
      ].join("\n");
      await reserveWrite(db, user.userId);
      const postId = crypto.randomUUID();
      const now = Date.now();
      await db.batch([
        db.insert(posts).values({ id: postId, title, slug, createdAt: now }),
        db.insert(postDrafts).values({ postId, markdown, updatedAt: now }),
        db.insert(postPublished).values({ postId, markdown, publishedAt: now, updatedAt: now }),
        ...(tags.length ? [db.insert(postTags).values(tags.map(tag => ({ postId, tag })))] : []),
      ]);
      return { slug, path: "/writing/" + slug };
    },
  });

  return {
    list: () => tools.map(({ name, description, properties, required, write, external }) => ({
      name, description, inputSchema: { type: "object", properties, required, additionalProperties: false },
      annotations: { readOnlyHint: !write, destructiveHint: false, openWorldHint: !!external },
    })),
    async call(name: string, args: Args) {
      const tool = tools.find(t => t.name === name);
      if (!tool) throw new ToolError("工具不存在或令牌无权调用");
      validate(tool, args);
      return tool.run(args);
    },
  };
}
