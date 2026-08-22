"use client";

import type { ReactNode } from "react";
import { Topbar, type Crumb } from "@/components/layout/Topbar";
import { useMenuToggle } from "@/components/layout/DashboardShell";

export function PageFrame({
  title,
  subtitle,
  breadcrumbs,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs?: Crumb[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  const onMenuClick = useMenuToggle();

  return (
    <>
      <Topbar
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        onMenuClick={onMenuClick}
        actions={actions}
      />
      <main className="relative flex-1 animate-fade-in p-4 sm:p-7">{children}</main>
    </>
  );
}
