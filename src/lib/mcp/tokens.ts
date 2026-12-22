import { and, desc, eq, gt } from "drizzle-orm";
import type { Db } from "@/db";
import { mcpTokens, users } from "@/db/schema";
import { isStaffRole } from "@/lib/auth/roles";

function hex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

export function generateToken() {
  return "aj_mcp_" + hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function digestToken(token: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}

export async function authenticate(db: Db, header: string | null) {
  const token = /^Bearer (aj_mcp_[a-f0-9]{64})$/i.exec(header ?? "")?.[1];
  if (!token) return null;
  const row = await db.select({
    userId: users.id, role: users.role,
    canComment: mcpTokens.canComment, canPublish: mcpTokens.canPublish,
  }).from(mcpTokens).innerJoin(users, eq(users.id, mcpTokens.userId))
    .where(and(eq(mcpTokens.digest, await digestToken(token)), gt(mcpTokens.expiresAt, Date.now()))).get();
  if (!row) return null;
  return { userId: row.userId, canComment: row.canComment, canPublish: row.canPublish && isStaffRole(row.role) };
}

export type Principal = NonNullable<Awaited<ReturnType<typeof authenticate>>>;

export function listTokens(db: Db, userId: string) {
  const { id, name, canComment, canPublish, expiresAt } = mcpTokens;
  return db.select({ id, name, canComment, canPublish, expiresAt }).from(mcpTokens)
    .where(and(eq(mcpTokens.userId, userId), gt(expiresAt, Date.now())))
    .orderBy(desc(mcpTokens.createdAt)).all();
}
