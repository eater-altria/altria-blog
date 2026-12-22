"use client";

import { useState } from "react";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import type { listTokens } from "@/lib/mcp/tokens";

type Tokens = Awaited<ReturnType<typeof listTokens>>;
type Props = { initial: Tokens; staff: boolean; siteKey?: string; endpoint: string };

function CopyButton({ value }: { value: string }) {
  const [label, setLabel] = useState("复制");
  return (
    <button type="button" className="text-sm text-[var(--accent)]" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setLabel("已复制");
      } catch {
        setLabel("请手动复制");
      }
      setTimeout(() => setLabel("复制"), 2000);
    }}>{label}</button>
  );
}

export function TokenManager({ initial, staff, siteKey, endpoint }: Props) {
  const [tokens, setTokens] = useState(initial);
  const [issued, setIssued] = useState<{ id: string; secret: string } | null>(null);
  const [challenge, setChallenge] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const config = `[mcp_servers.altria]
url = "${endpoint}"
bearer_token_env_var = "ALTRIA_MCP_TOKEN"`;

  async function manage(body: object, removeId?: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/mcp-tokens", {
        method: removeId ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "操作失败");
      } else if (removeId) {
        setTokens(items => items.filter(t => t.id !== removeId));
        if (issued?.id === removeId) setIssued(null);
      } else {
        setTokens(items => [data.token, ...items]);
        setIssued({ id: data.token.id, secret: data.secret });
      }
    } catch {
      setError("未能确认操作结果，请刷新后检查令牌列表。");
    } finally {
      if (!removeId) {
        setChallenge("");
        setAttempt(n => n + 1);
      }
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-card min-w-0 space-y-4 p-5 sm:p-7">
          {issued ? (
            <div role="status" className="space-y-4">
              <h2 className="text-xl font-semibold">保存新令牌</h2>
              <p>只显示一次。请存入密码管理器，勿发到聊天或提交到代码仓库。</p>
              <code className="block select-all break-all rounded-lg bg-[var(--code-bg)] p-3 text-sm">{issued.secret}</code>
              <CopyButton value={issued.secret} />
              <button className="button-secondary block px-4 py-2" onClick={() => setIssued(null)}>已保存，隐藏令牌</button>
            </div>
          ) : (
            <form className="grid gap-4 text-sm" onSubmit={e => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              void manage({ name: fields.get("name"), days: Number(fields.get("days")),
                canComment: fields.has("comment"), canPublish: fields.has("publish"), challenge });
            }}>
              <h2 className="text-xl font-semibold">创建令牌</h2>
              <label className="grid gap-2">名称
                <input className="input-shell min-w-0 px-3 py-2" name="name" required maxLength={64} placeholder="例如 Mac 上的 Codex" />
              </label>
              <label className="grid gap-2">有效期
                <select name="days" defaultValue="30" className="input-shell px-3 py-2">
                  {[7, 30, 90].map(n => <option key={n} value={n}>{n} 天</option>)}
                </select>
              </label>
              <fieldset className="space-y-2">
                <legend className="mb-2">默认可阅读公开文章和评论</legend>
                <label className="block"><input name="comment" type="checkbox" /> 以我的身份评论和回复</label>
                {staff && <label className="block"><input name="publish" type="checkbox" /> 公开上传图片、使用 Grok 生成封面（可能计费）和发布文章</label>}
              </fieldset>
              <p className="text-xs leading-5 text-[var(--muted)]">写入权限允许 Agent 直接公开内容。每个账号每分钟最多写入 5 次。</p>
              <div className="min-w-0 overflow-auto"><TurnstileWidget key={attempt} siteKey={siteKey} onTokenChange={setChallenge} /></div>
              <button className="button-primary justify-self-start px-4 py-2 disabled:opacity-50" disabled={busy || !challenge}>创建令牌</button>
            </form>
          )}
        </section>
        <section className="surface-card min-w-0 space-y-4 p-5 text-sm leading-6 sm:p-7">
          <h2 className="text-xl font-semibold">连接 Agent</h2>
          <p>添加远程 MCP 服务器，选择 Streamable HTTP，填入下方地址。</p>
          <div className="flex flex-wrap justify-between gap-2">
            <code className="break-all">{endpoint}</code><CopyButton value={endpoint} />
          </div>
          <p>在 Bearer Token 栏粘贴令牌。如果客户端要求填写请求头，请使用 <code>Authorization</code>，值为 <code>Bearer &lt;令牌&gt;</code>。</p>
          <div className="flex justify-between"><h3 className="font-semibold">Codex 配置</h3><CopyButton value={config} /></div>
          <pre className="overflow-auto rounded-lg bg-[var(--code-bg)] p-3 text-xs leading-6">{config}</pre>
          <p>将配置加入 <code>~/.codex/config.toml</code>，在启动 Codex 的环境中设置 <code>ALTRIA_MCP_TOKEN</code>，重启后用 <code>/mcp</code> 检查连接。</p>
        </section>
      </div>
      {error && <p role="alert" className="text-[var(--danger)]">{error}</p>}
      <section className="surface-card space-y-4 p-5 sm:p-7">
        <h2 className="text-xl font-semibold">有效令牌</h2>
        {!tokens.length && <p className="text-sm text-[var(--muted)]">还没有有效令牌。</p>}
        {tokens.map(t => (
          <div key={t.id} className="flex items-center justify-between gap-4 border-t border-[var(--surface-border)] pt-4">
            <div className="min-w-0">
              <p className="break-all font-medium">{t.name}</p>
              <p className="text-sm text-[var(--muted)]">阅读{t.canComment && " · 评论"}{staff && t.canPublish && " · 上传图片、生成封面和发文"} · {new Date(t.expiresAt).toISOString().slice(0, 10)} 到期（UTC）</p>
            </div>
            <button className="shrink-0 text-sm text-[var(--danger)]" disabled={busy} onClick={() => {
              if (confirm(`确定撤销「${t.name}」？使用它的 Agent 将立即失去访问权限。`)) void manage({ id: t.id }, t.id);
            }}>撤销</button>
          </div>
        ))}
      </section>
    </div>
  );
}
