"use client";

import type { ReactNode } from "react";

export function StatusBadge({ active }: { active: boolean }) {
  if (active) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-[var(--success-soft)] px-2.5 py-1 text-[11px] font-bold tracking-wide text-[var(--success)] uppercase">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
        </span>
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-[var(--warning-soft)] px-2.5 py-1 text-[11px] font-bold tracking-wide text-[var(--warning)] uppercase">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--warning)]" />
      Inactive
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand)] shadow-[inset_0_1px_0_rgb(255_255_255_/_0.6)]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M4 7h16M4 12h10M4 17h7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <h3 className="text-base font-bold tracking-tight text-[var(--ink)]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[var(--ink-muted)]">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-sm text-[var(--ink-muted)]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--brand)]" />
      {label}
    </div>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "info";
  children: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-[var(--danger)]/15 bg-[var(--danger-soft)] text-[var(--danger)]"
      : "border-[var(--brand)]/15 bg-[var(--brand-soft)] text-[var(--brand)]";
  return (
    <div className={`rounded-[var(--radius-md)] border px-3.5 py-3 text-sm font-medium ${styles}`} role="alert">
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "neutral" | "success" | "warning" | "brand";
}) {
  const toneClass = {
    neutral: "from-slate-50 to-white",
    success: "from-emerald-50 to-white",
    warning: "from-amber-50 to-white",
    brand: "from-cyan-50 to-white",
  }[tone];

  return (
    <div
      className={`rounded-[var(--radius-lg)] border border-[var(--border)] bg-gradient-to-br ${toneClass} p-4 shadow-[var(--shadow-sm)]`}
    >
      <p className="text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
        {label}
      </p>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-[var(--ink-subtle)]">{hint}</p> : null}
    </div>
  );
}
