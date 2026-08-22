"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconMenu } from "@/components/ui/Icons";

export type Crumb = {
  label: string;
  href?: string;
};

type Props = {
  title: string;
  subtitle?: string;
  breadcrumbs?: Crumb[];
  onMenuClick: () => void;
  actions?: ReactNode;
};

export function Topbar({ title, subtitle, breadcrumbs, onMenuClick, actions }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--surface-raised)]/85 backdrop-blur-xl">
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[var(--brand)]/20 to-transparent" />
      <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-white text-[var(--ink-muted)] shadow-[var(--shadow-sm)] hover:bg-[var(--surface)] lg:hidden"
            aria-label="Open menu"
          >
            <IconMenu size={18} />
          </button>
          <div className="min-w-0">
            {breadcrumbs && breadcrumbs.length > 0 ? (
              <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[var(--ink-subtle)] uppercase">
                {breadcrumbs.map((crumb, index) => (
                  <span key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
                    {index > 0 ? <span className="opacity-40">/</span> : null}
                    {crumb.href ? (
                      <Link href={crumb.href} className="hover:text-[var(--brand)]">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="text-[var(--ink-muted)]">{crumb.label}</span>
                    )}
                  </span>
                ))}
              </nav>
            ) : null}
            <h1 className="truncate text-xl font-extrabold tracking-tight text-[var(--ink)] sm:text-[1.35rem]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-0.5 max-w-2xl truncate text-sm text-[var(--ink-muted)]">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}
