"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the digest in the browser console so a report can be matched to server logs.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="surface-card max-w-lg p-8 text-center sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          出错了
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-4xl">
          这个页面暂时打不开
        </h1>
        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
          页面渲染时遇到了一个意外错误。可以重试一次，如果还不行，稍后再来看看。
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-[var(--muted-strong)]">错误编号：{error.digest}</p>
        ) : null}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={reset} className="button-primary px-5 py-2.5 text-sm font-medium">
            重试
          </button>
          <Link href="/" className="button-secondary px-5 py-2.5 text-sm font-medium">
            回到首页
          </Link>
        </div>
      </div>
    </div>
  );
}
