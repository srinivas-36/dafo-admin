"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { SIDEBAR_GROUPS } from "@/lib/nav";
import { useAuth } from "@/contexts/AuthContext";
import {
  IconChevron,
  IconDatabase,
  IconHome,
  IconLogout,
} from "@/components/ui/Icons";

type Props = {
  onNavigate?: () => void;
};

function initials(email?: string | null) {
  if (!email) return "AD";
  const local = email.split("@")[0] ?? "ad";
  return local.slice(0, 2).toUpperCase();
}

export function Sidebar({ onNavigate }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of SIDEBAR_GROUPS) {
      initial[group.id] = group.items.some((item) => pathname.startsWith(item.href));
    }
    if (!Object.values(initial).some(Boolean)) {
      initial["master-data"] = true;
    }
    return initial;
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="relative flex h-full w-[272px] flex-col overflow-hidden bg-[var(--sidebar)] text-[var(--sidebar-text)]">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 20% -10%, rgb(26 107 122 / 0.45), transparent 55%), radial-gradient(ellipse 60% 40% at 100% 100%, rgb(217 119 6 / 0.12), transparent 50%)",
        }}
      />

      <div className="relative border-b border-white/8 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--brand-muted)] to-[var(--brand)] text-sm font-extrabold tracking-tight text-white shadow-[0_8px_20px_rgb(13_79_92_/_0.4)]">
            DT
            <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--sidebar)] bg-emerald-400" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold tracking-tight text-white">DafoTalk</p>
            <p className="truncate text-[10px] font-semibold tracking-[0.16em] text-[var(--sidebar-text)] uppercase">
              Admin Console
            </p>
          </div>
        </div>
      </div>

      <nav className="relative flex-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.14em] text-white/35 uppercase">
          Workspace
        </p>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={`group mb-1 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-all ${
            pathname === "/dashboard"
              ? "bg-white/10 text-[var(--sidebar-text-active)] shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.06)]"
              : "hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text-active)]"
          }`}
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
              pathname === "/dashboard"
                ? "bg-[var(--brand)] text-white"
                : "bg-white/5 text-[var(--sidebar-text)] group-hover:text-white"
            }`}
          >
            <IconHome size={15} />
          </span>
          <span className="font-medium">Overview</span>
        </Link>

        <div className="mt-5 space-y-1">
          <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.14em] text-white/35 uppercase">
            Catalog
          </p>
          {SIDEBAR_GROUPS.map((group) => {
            const open = openGroups[group.id] ?? false;
            const groupActive = group.items.some((item) => pathname.startsWith(item.href));
            return (
              <div key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    groupActive
                      ? "text-[var(--sidebar-text-active)]"
                      : "hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text-active)]"
                  }`}
                  aria-expanded={open}
                >
                  <span className="flex items-center gap-2.5 font-semibold">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5">
                      <IconDatabase size={15} />
                    </span>
                    {group.label}
                  </span>
                  <IconChevron
                    size={14}
                    className={`opacity-60 transition-transform duration-200 ${open ? "rotate-90" : ""}`}
                  />
                </button>
                {open ? (
                  <ul className="mt-1 ml-4 space-y-0.5 border-l border-white/10 pl-3">
                    {group.items.map((item) => {
                      const active =
                        pathname === item.href || pathname.startsWith(`${item.href}/`);
                      const ItemIcon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            className={`relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-all ${
                              active
                                ? "bg-[var(--sidebar-active)] font-semibold text-[var(--sidebar-text-active)] shadow-[inset_3px_0_0_0_var(--brand-muted)]"
                                : "text-[var(--sidebar-text)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-text-active)]"
                            }`}
                          >
                            {ItemIcon ? (
                              <ItemIcon size={14} className="opacity-80" />
                            ) : null}
                            <span className="truncate">{item.label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      </nav>

      <div className="relative border-t border-white/8 p-3">
        <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand-muted)] to-[var(--brand)] text-[11px] font-bold text-white">
              {initials(user?.email)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user?.email ?? "—"}</p>
              <p className="truncate text-[11px] text-[var(--sidebar-text)]">Staff administrator</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              logout();
              router.replace("/login");
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-[var(--sidebar-text)] transition-colors hover:bg-white/10 hover:text-white"
          >
            <IconLogout size={14} />
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
