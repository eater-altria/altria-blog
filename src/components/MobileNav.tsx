"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";

type NavUser = {
  email: string;
  username: string | null;
  isStaff: boolean;
} | null;

const linkClass =
  "rounded-xl px-3 py-2.5 text-sm text-[var(--muted)] transition hover:bg-[var(--surface-raised)] hover:text-[var(--foreground)]";

export const MobileNav = ({ user }: { user: NavUser }) => {
  const [open, setOpen] = useState(false);

  // Close on Escape; lock body scroll while the menu is open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="relative md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "关闭菜单" : "打开菜单"}
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--surface-border)] bg-[var(--surface-raised)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-raised-strong)] hover:text-[var(--foreground)]"
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </button>

      {open && (
        <div className="fixed inset-0 z-40" aria-hidden onClick={close} />
      )}
      <div
        className={`absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-56 origin-top-right flex-col gap-1 rounded-2xl border border-[var(--line-soft)] bg-[var(--background)] p-2 shadow-xl transition duration-200 ease-out motion-reduce:transition-none ${
          open
            ? "scale-100 opacity-100 translate-y-0"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
        }`}
      >
        <Link href="/writing" className={linkClass} onClick={close}>
          写作
        </Link>
        <Link href="/search" className={linkClass} onClick={close}>
          搜索
        </Link>
        <Link href="/rss.xml" className={linkClass} onClick={close}>
          订阅
        </Link>
        {user?.isStaff && (
          <Link href="/admin" className={linkClass} onClick={close}>
            管理后台
          </Link>
        )}
        <div className="my-1 border-t border-[var(--line-soft)]" />
        {!user ? (
          <>
            <Link href="/login" className={linkClass} onClick={close}>
              登录
            </Link>
            <Link href="/register" className={linkClass} onClick={close}>
              注册
            </Link>
          </>
        ) : (
          <>
            <Link href="/me" className={linkClass} onClick={close}>
              我的资料
            </Link>
            <span
              className="truncate px-3 py-2 text-xs text-[var(--muted-strong)]"
              title={user.email}
            >
              {user.username ?? user.email}
            </span>
            <div onClick={close}>
              <LogoutButton />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const iconProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const MenuIcon = () => (
  <svg {...iconProps}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

const CloseIcon = () => (
  <svg {...iconProps}>
    <path d="M6 6l12 12M18 6l-12 12" />
  </svg>
);
