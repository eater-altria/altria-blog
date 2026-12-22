import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { getCurrentUser, isStaffRole } from "@/lib/auth/guards";
import { listTokens } from "@/lib/mcp/tokens";
import { getTurnstileSiteKey } from "@/lib/public-env";
import { absoluteUrl } from "@/lib/site";
import { TokenManager } from "./TokenManager";

export default async function McpSettings() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const tokens = await listTokens(await getDb(), user.id);
  return (
    <section className="mx-auto max-w-4xl space-y-8">
      <Link href="/me" className="text-sm text-[var(--accent)]">← 用户中心</Link>
      <header className="space-y-3">
        <h1 className="text-4xl font-semibold">MCP 令牌</h1>
        <p className="leading-7 text-[var(--muted)]">为每个 Agent 创建独立令牌，随时可以单独撤销。</p>
      </header>
      <TokenManager initial={tokens} staff={isStaffRole(user.role)} siteKey={await getTurnstileSiteKey()}
        endpoint={absoluteUrl("/mcp")} />
    </section>
  );
}
