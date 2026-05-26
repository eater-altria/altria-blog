"use client";

import { useState } from "react";
import { upsertFrontmatterField } from "@/lib/frontmatter-edit";

type CoverGenerateButtonProps = {
  /** Current editor markdown — sent to the AI and patched with the resulting `cover`. */
  markdown: string;
  /** Receives the markdown with the generated cover written into frontmatter. */
  onUpdate: (next: string) => void;
  disabled?: boolean;
};

/**
 * Optional "generate an AI cover" action for the post editor. On success it uploads the
 * image to R2 (server side) and writes the returned URL into the draft's `cover` frontmatter.
 */
export function CoverGenerateButton({ markdown, onUpdate, disabled }: CoverGenerateButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/cover/generate", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        imageUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.imageUrl) {
        setError(data.error ?? "封面生成失败");
        return;
      }
      setCoverUrl(data.imageUrl);
      onUpdate(upsertFrontmatterField(markdown, "cover", data.imageUrl));
    } catch {
      setError("请求失败，请稍后重试");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || disabled}
          onClick={handleGenerate}
          className="button-secondary px-4 py-2.5 text-sm disabled:opacity-60"
        >
          {busy ? "生成封面中…（约 10–30 秒）" : "AI 生成封面"}
        </button>
        <span className="text-xs text-[var(--muted)]">
          可选。读取当前正文，生成一张配图并写入 <code className="font-mono">cover</code> 元数据。
        </span>
      </div>
      {coverUrl ? (
        <a href={coverUrl} target="_blank" rel="noreferrer" className="inline-flex">
          {/* admin preview of an arbitrary R2 URL; next/image is not a fit here */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={coverUrl}
            alt="生成的封面预览"
            className="max-h-40 rounded-xl border border-[var(--surface-border)]"
          />
        </a>
      ) : null}
      {error ? (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
