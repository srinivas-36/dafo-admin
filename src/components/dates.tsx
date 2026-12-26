"use client";

import { useState } from "react";
import { Button, Field, Input, Pop, Tabs } from "@/components/ui";

const PRESETS: [string, number][] = [["7 days", 7], ["30 days", 30], ["90 days", 90], ["12 months", 365]];
/** Days are UTC everywhere, so a date means the same thing to every admin. */
export const iso = (date: Date) => date.toISOString().slice(0, 10);
export const back = (days: number) => iso(new Date(Date.now() - (days - 1) * 86_400_000));
export const nice = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function DateRange({ from, to, onChange, today }: { from: string; to: string; onChange: (from: string, to: string) => void; today?: boolean }) {
  const presets: [string, number][] = today ? [["Today", 1], ...PRESETS.slice(0, 3)] : PRESETS;
  const preset = to === iso(new Date()) ? presets.find(([, n]) => back(n) === from)?.[1] : undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs value={String(preset ?? "")} onChange={(n) => onChange(back(Number(n)), iso(new Date()))} items={presets.map(([label, n]) => ({ value: String(n), label }))} />
      <Pop align="right" label={preset ? "Other dates" : from === to ? nice(from) : `${nice(from)} to ${nice(to)}`}>{(close) => <Dates key={`${from}${to}`} from={from} to={to} apply={(f, t) => { onChange(f, t); close(); }} />}</Pop>
    </div>
  );
}

function Dates({ from, to, apply }: { from: string; to: string; apply: (from: string, to: string) => void }) {
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  return (
    <form className="space-y-3 p-1" onSubmit={(e) => { e.preventDefault(); apply(a, b); }}>
      <Field label="From">{(id) => <Input id={id} type="date" required max={b} value={a} onChange={(e) => setA(e.target.value)} />}</Field>
      <Field label="Until">{(id) => <Input id={id} type="date" required min={a} max={iso(new Date())} value={b} onChange={(e) => setB(e.target.value)} />}</Field>
      <Button type="submit" look="main" className="w-full">Show these dates</Button>
    </form>
  );
}
