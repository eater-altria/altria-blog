import { sameOrigin } from "@/lib/mcp/origin";
import { getDb } from "@/db";
import { dispatch, rpcError, versions } from "@/lib/mcp/protocol";
import { authenticate } from "@/lib/mcp/tokens";
import { createTools } from "@/lib/mcp/tools";
import { BLOG_IMAGE_MAX_BYTES } from "@/lib/uploads";

async function handle(req: Request) {
  const origin = req.headers.get("origin");
  if (origin !== null && !sameOrigin(req)) return new Response(null, { status: 403 });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });

  const db = await getDb();
  const user = await authenticate(db, req.headers.get("authorization"));
  if (!user) return new Response(null, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="altria-blog"' } });
  const version = req.headers.get("mcp-protocol-version");
  if (version !== null && !versions.includes(version)) return new Response(null, { status: 400 });
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return new Response(null, { status: 415 });
  }

  const maxBytes = 512 * 1024 + (user.canPublish ? 4 * Math.ceil(BLOG_IMAGE_MAX_BYTES / 3) : 0);
  const reader = req.body?.getReader();
  if (!reader) return rpcError(-32700, "Parse error", null, 400);
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    bytes += chunk.value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
  let message: unknown;
  try {
    message = JSON.parse(text + decoder.decode());
  } catch {
    return rpcError(-32700, "Parse error", null, 400);
  }
  return dispatch(message, createTools(db, user));
}

async function endpoint(req: Request) {
  const response = await handle(req);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export { endpoint as POST, endpoint as GET, endpoint as DELETE };
