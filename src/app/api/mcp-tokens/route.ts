import { sameOrigin } from "@/lib/mcp/origin";
import { and, eq, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { mcpTokens } from "@/db/schema";
import { getCurrentUser, isStaffRole } from "@/lib/auth/guards";
import { digestToken, generateToken } from "@/lib/mcp/tokens";
import { verifyTurnstileToken } from "@/lib/turnstile";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

async function manage(req: Request) {
  if (!sameOrigin(req) ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply({ error: "请求来源无效" }, 403);
  }
  const user = await getCurrentUser();
  if (!user) return reply({ error: "请重新登录" }, 401);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return reply({ error: "请求格式错误" }, 400);
  const db = await getDb();
  const owner = eq(mcpTokens.userId, user.id);
  if (req.method === "DELETE") {
    if (typeof body.id !== "string") return reply({ error: "请选择令牌" }, 400);
    await db.delete(mcpTokens).where(and(owner, eq(mcpTokens.id, body.id)));
    return reply({ ok: true });
  }

  const { name, days, canComment, canPublish, challenge } = body;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 64 ||
      ![7, 30, 90].includes(days) || typeof canComment !== "boolean" || typeof canPublish !== "boolean") {
    return reply({ error: "请检查名称、有效期和权限" }, 400);
  }
  if (canPublish && !isStaffRole(user.role)) return reply({ error: "仅管理员可以发布文章" }, 403);
  const verified = await verifyTurnstileToken(req, typeof challenge === "string" ? challenge : "");
  if (!verified.ok) return reply({ error: verified.message }, verified.status ?? 400);

  const secret = generateToken();
  const createdAt = Date.now();
  const token = {
    id: crypto.randomUUID(), name: name.trim(), canComment, canPublish,
    expiresAt: createdAt + days * 86400000,
  };
  await db.batch([
    db.delete(mcpTokens).where(and(owner, lte(mcpTokens.expiresAt, createdAt))),
    db.insert(mcpTokens).values({ ...token, userId: user.id, createdAt, digest: await digestToken(secret) }),
  ]);
  return reply({ token, secret }, 201);
}

export { manage as POST, manage as DELETE };
