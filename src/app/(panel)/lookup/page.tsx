"use client";

import Link from "next/link";
import { Card, Loading, PageHead, Problem } from "@/components/ui";
import { number } from "@/lib/format";
import { useData } from "@/lib/use-data";
import type { Lookup } from "@/components/lookup-form";

export default function LookupPage() {
  const { data, error, reload } = useData<Lookup[]>("lookup");
  const groups = [...new Set(data?.map((l) => l.group))];
  return (
    <>
      <PageHead title="Lists" note="The lists students choose from in the app. Changes are live straight away." />
      {error && <Problem retry={reload}>{error}</Problem>}
      {!data && !error && <Card><Loading /></Card>}
      <div className="space-y-7">
        {groups.map((g) => (
          <section key={g}>
            <h2 className="mb-3 font-bold">{g}</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data?.filter((l) => l.group === g).map((l) => (
                <Link key={l.key} href={`/lookup/${l.key}`} className="flex items-start gap-3 rounded-[18px] border border-line bg-card p-5 hover:border-brand/50">
                  <div className="flex-1"><p className="font-semibold">{l.label}</p><p className="text-[13px] text-soft">{l.description}</p></div>
                  <span className="rounded-full bg-sunken px-2.5 py-0.5 text-[13px] font-semibold tabular-nums">{number(l.count)}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
