"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success" | "soft";
type Size = "sm" | "md" | "icon";

const variantClass: Record<Variant, string> = {
  primary:
    "bg-[var(--brand)] text-white hover:bg-[var(--brand-hover)] shadow-[0_1px_2px_rgb(13_79_92_/_0.25),inset_0_1px_0_rgb(255_255_255_/_0.12)]",
  secondary:
    "bg-[var(--surface-raised)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--surface)] hover:border-[var(--border-strong)] shadow-[var(--shadow-sm)]",
  soft: "bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[#d5e9ed]",
  ghost: "bg-transparent text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)]",
  danger: "bg-[var(--danger-soft)] text-[var(--danger)] hover:bg-[#ffe4e6] border border-transparent",
  success: "bg-[var(--success-soft)] text-[var(--success)] hover:bg-[#d1fae5] border border-transparent",
};

const sizeClass: Record<Size, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-[var(--radius-sm)]",
  md: "h-10 px-4 text-sm gap-2 rounded-[var(--radius-md)]",
  icon: "h-8 w-8 rounded-[var(--radius-sm)]",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  disabled,
  ...props
}: Props) {
  return (
    <button
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${variantClass[variant]} ${sizeClass[size]} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
}
