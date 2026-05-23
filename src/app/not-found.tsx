import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="surface-card max-w-lg p-8 text-center sm:p-10">
        <p className="text-xs font-medium uppercase tracking-[0.24em] text-[var(--muted-strong)]">
          404
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-4xl">
          页面走丢了
        </h1>
        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
          这个链接可能已经失效，或者文章还没发布。从下面回到主路径继续逛吧。
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="button-primary px-5 py-2.5 text-sm font-medium">
            回到首页
          </Link>
          <Link href="/writing" className="button-secondary px-5 py-2.5 text-sm font-medium">
            浏览文章归档
          </Link>
        </div>
      </div>
    </div>
  );
}
