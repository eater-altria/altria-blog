import { sqliteTable, text, integer, primaryKey } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  username: text("username"),
  avatarKey: text("avatar_key"),
  avatarUrl: text("avatar_url"),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at").notNull(),
});

export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const postDrafts = sqliteTable("post_drafts", {
  postId: text("post_id")
    .primaryKey()
    .references(() => posts.id, { onDelete: "cascade" }),
  markdown: text("markdown").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const postPublished = sqliteTable("post_published", {
  postId: text("post_id")
    .primaryKey()
    .references(() => posts.id, { onDelete: "cascade" }),
  markdown: text("markdown").notNull(),
  readCount: integer("read_count").notNull().default(0),
  publishedAt: integer("published_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  postId: text("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  /** If set, this row is a reply to another comment on the same post (see migration FK). */
  parentCommentId: text("parent_comment_id"),
  body: text("body").notNull(),
  createdAt: integer("created_at").notNull(),
});

/** Topic tags per post, rewritten from frontmatter on publish. Composite PK (post_id, tag). */
export const postTags = sqliteTable(
  "post_tags",
  {
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tag: text("tag").notNull(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.tag] })],
);

/** Fixed-window rate-limit counters for `/api/tts`. Bucket key encodes subject + window. */
export const ttsRateLimit = sqliteTable("tts_rate_limit", {
  bucketKey: text("bucket_key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: integer("window_start").notNull(),
});

export type User = typeof users.$inferSelect;
export type Post = typeof posts.$inferSelect;

export const mcpTokens = sqliteTable("mcp_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  digest: text("digest").notNull().unique(),
  canComment: integer("can_comment", { mode: "boolean" }).notNull(),
  canPublish: integer("can_publish", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

export const mcpWriteLimits = sqliteTable("mcp_write_limits", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  windowStart: integer("window_start").notNull(),
  writes: integer("writes").notNull(),
});
