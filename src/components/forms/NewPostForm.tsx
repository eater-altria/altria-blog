"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MarkdownEditor } from "@/components/forms/MarkdownEditor";
import { CoverGenerateButton } from "@/components/forms/CoverGenerateButton";

export const NewPostForm = () => {
  const router = useRouter();
  const [markdown, setMarkdown] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "保存文章失败");
        setBusy(false);
        return;
      }
      const id = (data as { id?: string }).id;
      router.push(`/admin/posts/${id}`);
      router.refresh();
    } catch {
      setError("请求失败，请稍后重试");
      setBusy(false);
    }
  };

  return (
    <form className="mt-8 flex flex-col gap-4" onSubmit={handleSubmit}>
      <MarkdownEditor
        label="Markdown 草稿"
        aria-label="Markdown 草稿内容"
        minHeightClassName="min-h-[460px]"
        placeholder={"---\\ntitle: 文章标题\\nslug: article-slug\\n---\\n\\n在这里写 Markdown..."}
        value={markdown}
        onChange={setMarkdown}
        required
        disabled={busy}
      />
      <p className="text-xs text-[var(--muted)]">
        可选 YAML frontmatter：<code className="font-mono">title</code>、{" "}
        <code className="font-mono">slug</code>。保存后仍是草稿，发布后访客才可见。
      </p>
      <CoverGenerateButton markdown={markdown} onUpdate={setMarkdown} disabled={busy} />
      {error && (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          disabled={busy}
          type="submit"
          className="button-primary px-4 py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {busy ? "保存中..." : "保存草稿"}
        </button>
      </div>
    </form>
  );
};
