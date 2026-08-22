"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageFrame } from "@/components/layout/PageFrame";
import { MASTER_DATA_NAV } from "@/lib/nav";
import { resourceFromHref } from "@/lib/resources";
import { useAuth } from "@/contexts/AuthContext";
import { listResource } from "@/lib/api";
import { IconArrowRight, IconShield, IconSpark } from "@/components/ui/Icons";
import { LoadingBlock } from "@/components/ui/Feedback";

type Counts = Record<string, number>;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [counts, setCounts] = useState<Counts>({});
  const [loadingCounts, setLoadingCounts] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const entries = await Promise.all(
          MASTER_DATA_NAV.items.map(async (item) => {
            const endpoint = resourceFromHref(item.href)?.endpoint;
            if (!endpoint) return [item.href, 0] as const;
            try {
              const data = await listResource(endpoint, { per_page: 1 });
              return [item.href, data.count] as const;
            } catch {
              return [item.href, 0] as const;
            }
          }),
        );
        if (!cancelled) {
          setCounts(Object.fromEntries(entries));
        }
      } finally {
        if (!cancelled) setLoadingCounts(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <PageFrame
      title="Overview"
      subtitle="Operate DafoTalk catalog data with confidence."
      breadcrumbs={[{ label: "Workspace" }, { label: "Overview" }]}
    >
      <section className="relative mb-7 overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--sidebar)] text-white shadow-[var(--shadow-md)]">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 80% at 90% 20%, rgb(26 107 122 / 0.45), transparent 55%), radial-gradient(ellipse 50% 60% at 0% 100%, rgb(217 119 6 / 0.18), transparent 50%)",
          }}
        />
        <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div className="animate-fade-in">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-teal-100/90 uppercase">
              <IconShield size={12} />
              Staff workspace
            </div>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              {greeting()}
              <span className="block text-teal-100/80 sm:inline sm:before:content-['_·_']">
                {user?.email?.split("@")[0] ?? "Admin"}
              </span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65">
              Manage reference data that powers sign-up, universities, courses,
              and student discovery. Changes here affect the live product.
            </p>
          </div>
          <div
            className="grid grid-cols-2 gap-3 animate-fade-in"
            style={{ animationDelay: "80ms" }}
          >
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-bold tracking-[0.1em] text-white/45 uppercase">
                Catalog tables
              </p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">
                {MASTER_DATA_NAV.items.length}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-bold tracking-[0.1em] text-white/45 uppercase">
                Total records
              </p>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">
                {loadingCounts ? "—" : totalRecords}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold tracking-tight text-[var(--ink)]">
            <IconSpark size={16} className="text-[var(--brand)]" />
            Master Data
          </h3>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Jump into any catalog resource
          </p>
        </div>
      </div>

      {loadingCounts ? (
        <div className="surface-panel">
          <LoadingBlock label="Loading catalog summary…" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {MASTER_DATA_NAV.items.map((item, index) => {
            const ItemIcon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group surface-panel relative overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand)]/25 hover:shadow-[var(--shadow-md)] animate-fade-in"
                style={{ animationDelay: `${index * 45}ms` }}
              >
                <div className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-[var(--brand)] to-[var(--brand-muted)] transition-transform duration-300 group-hover:scale-x-100" />
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] transition-colors group-hover:bg-[var(--brand)] group-hover:text-white">
                    {ItemIcon ? <ItemIcon size={18} /> : null}
                  </span>
                  <span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-bold tabular-nums text-[var(--ink-muted)]">
                    {counts[item.href] ?? 0}
                  </span>
                </div>
                <div className="mt-4 flex items-start justify-between gap-2">
                  <h4 className="font-bold tracking-tight text-[var(--ink)] group-hover:text-[var(--brand)]">
                    {item.label}
                  </h4>
                  <IconArrowRight
                    size={16}
                    className="mt-0.5 text-[var(--ink-subtle)] transition-all group-hover:translate-x-0.5 group-hover:text-[var(--brand)]"
                  />
                </div>
                {item.description ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.description}
                  </p>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </PageFrame>
  );
}
