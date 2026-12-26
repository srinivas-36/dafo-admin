"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { duration, number } from "@/lib/format";

export type Point = { day: string; value: number };
export type Rank = { label: string; value: number; rest?: boolean };
export type Stat = { key: string; label: string; value: number | null; before: number | null; unit: string; good: "up" | "down"; note: string };
export type Step = "day" | "week" | "month";

const date = (day: string, step: Step = "day") => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, step === "month" ? { month: "short", year: "numeric" } : { day: "numeric", month: "short" });
const said = (day: string, step: Step) => (step === "week" ? `week of ${date(day)}` : date(day, step));
/** A round number at or above the highest value, so the scale is easy to read. */
function ceiling(value: number) {
  if (value <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= value && Number.isInteger(n / 2)) ?? 10 * unit;
}

/** One measure over time. Hover or use the arrow keys to read a bar; a hidden table holds every value. */
export function Bars({ points, name, step = "day", height = 180 }: { points: Point[]; name: string; step?: Step; height?: number }) {
  const [at, setAt] = useState<number | null>(null);
  if (!points.length) return null;
  const top = ceiling(Math.max(...points.map((p) => p.value)));
  const shown = at === null ? null : points[Math.min(at, points.length - 1)];
  const total = points.reduce((sum, p) => sum + p.value, 0);
  return (
    <div>
      <p className="mb-3 h-5 text-[13px] text-soft" aria-live="polite">{shown ? <><b className="text-ink">{number(shown.value)}</b>, {said(shown.day, step)}</> : `${number(total)} in total`}</p>
      <div className="flex gap-3">
        <div aria-hidden className="flex flex-col justify-between text-right text-[11.5px] text-faint tabular-nums" style={{ height }}><span className="-translate-y-1/2">{number(top)}</span><span>{number(top / 2)}</span><span className="translate-y-1/2">0</span></div>
        <div className="min-w-0 flex-1">
          <div role="img" aria-label={`${name} per ${step}. ${number(total)} in total.`} tabIndex={0} className="relative flex items-end gap-[2px]" style={{ height }}
            onMouseLeave={() => setAt(null)} onBlur={() => setAt(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") { e.preventDefault(); setAt((i) => Math.min(points.length - 1, (i ?? -1) + 1)); }
              if (e.key === "ArrowLeft") { e.preventDefault(); setAt((i) => Math.max(0, (i ?? points.length) - 1)); }
            }}>
            {[0, 50, 100].map((y) => <span key={y} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${y}%` }} />)}
            {points.map((p, i) => (
              <div key={p.day} className="relative flex h-full min-w-0 flex-1 items-end justify-center" onMouseEnter={() => setAt(i)}>
                <div className={`w-full max-w-7 rounded-t-[4px] bg-brand transition-opacity ${at !== null && at !== i ? "opacity-35" : ""}`} style={{ height: p.value ? `max(3px, ${(p.value / top) * 100}%)` : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11.5px] text-faint"><span>{date(points[0].day, step)}</span>{points.length > 6 && <span className="hidden sm:block">{date(points[Math.floor((points.length - 1) / 2)].day, step)}</span>}{points.length > 1 && <span>{date(points[points.length - 1].day, step)}</span>}</div>
        </div>
      </div>
      <table className="sr-only"><caption>{name}</caption><tbody>{points.map((p) => <tr key={p.day}><th>{said(p.day, step)}</th><td>{p.value}</td></tr>)}</tbody></table>
    </div>
  );
}

/** Two weeks side by side: last week lighter, this week full colour. */
export function TwoWeeks({ points, name }: { points: Point[]; name: string }) {
  const top = Math.max(1, ...points.map((p) => p.value));
  const half = points.length - 7;
  return (
    <div>
      <div role="img" aria-label={`${name}, last two weeks`} className="flex h-16 items-end gap-[5px]">
        {points.map((p, i) => <div key={p.day} title={`${date(p.day)}: ${number(p.value)}`} className="flex h-full flex-1 items-end"><div className={`w-full rounded-t-[4px] bg-brand ${i < half ? "opacity-35" : ""}`} style={{ height: p.value ? `max(3px, ${(p.value / top) * 100}%)` : 2 }} /></div>)}
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-faint"><span>The week before</span><span>Last 7 days</span></div>
    </div>
  );
}

export function RankBars({ rows, ordered }: { rows: Rank[]; ordered?: boolean }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const top = Math.max(1, ...rows.map((r) => r.value));
  if (!total) return <p className="py-3 text-soft">Nothing to show for this time.</p>;
  return (
    <ul className="space-y-3.5" data-ordered={ordered}>
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1.5 flex justify-between gap-3 text-[13.5px]"><span className={`min-w-0 truncate ${row.rest ? "text-soft" : "font-semibold"}`}>{row.label}</span><span className="text-soft tabular-nums"><b className="text-ink">{number(row.value)}</b> {Math.round((row.value / total) * 100)}%</span></div>
          <div className="h-2 rounded-full bg-sunken"><div className={`h-2 rounded-full ${row.rest ? "bg-faint/60" : "bg-brand"}`} style={{ width: `${(row.value / top) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function showValue(value: number | null, unit: string) {
  if (value === null) return "No data";
  return unit === "seconds" ? duration(value) : unit === "%" ? `${value}%` : number(value);
}

/** Compared with the same number of days just before. */
export function Change({ stat }: { stat: Stat }) {
  const { value, before, unit, good } = stat;
  if (value === null || before === null || (unit === "seconds" && !before)) return null;
  if (!before && !value) return <span className="text-[13px] text-faint">Same as before</span>;
  const gap = unit === "%" ? value - before : before ? ((value - before) / before) * 100 : null;
  if (gap !== null && Math.abs(gap) < 0.5) return <span className="inline-flex items-center gap-1 text-[13px] text-faint"><Minus size={15} aria-hidden />Same as before</span>;
  const up = value > before;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${(good === "up") === up ? "text-good" : "text-bad"}`}>
      <Icon size={16} aria-hidden />{gap === null ? "Up" : `${Math.abs(gap) >= 10 ? Math.round(Math.abs(gap)) : Math.abs(gap).toFixed(1)}${unit === "%" ? " points" : "%"} ${up ? "up" : "down"}`}
      <span className="font-medium text-faint">from {showValue(before, unit)}</span>
    </span>
  );
}

export function StatTiles({ stats, action }: { stats: Stat[]; action?: ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-7 rounded-[18px] border border-line bg-card p-6 lg:grid-cols-3">
      {stats.map((s) => (
        <div key={s.key} className="min-w-0">
          <dt className="font-semibold text-soft">{s.label}</dt>
          <dd><span className="block text-[27px] leading-tight font-extrabold tracking-tight sm:text-[34px]">{showValue(s.value, s.unit)}</span><Change stat={s} />{s.note && <span className="block text-[13px] text-faint">{s.note}</span>}</dd>
        </div>
      ))}
      {action}
    </dl>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Calls by weekday and hour. Darker means more. */
export function HeatGrid({ grid, name }: { grid: number[][]; name: string }) {
  const [at, setAt] = useState<[number, number] | null>(null);
  const top = Math.max(1, ...grid.flat());
  const best = grid.flatMap((row, d) => row.map((n, h) => ({ d, h, n }))).sort((a, b) => b.n - a.n)[0];
  const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const [d, h] = at ?? [best.d, best.h];
  return (
    <div>
      <p className="mb-3 h-5 text-[13px] text-soft">{best.n ? <>{!at && "Busiest: "}<b className="text-ink">{DAYS[d]} {hour(h)}</b>, {number(grid[d][h])} {name}</> : "Nothing yet"}</p>
      <div className="overflow-x-auto pb-1">
        <div role="img" aria-label={`${name} by weekday and hour. Busiest: ${DAYS[best.d]} ${hour(best.h)}.`} className="grid min-w-[560px] gap-[3px]" style={{ gridTemplateColumns: "38px repeat(24, 1fr)" }} onMouseLeave={() => setAt(null)}>
          {grid.map((row, di) => (
            <Fragment key={DAYS[di]}>
              <span className="self-center text-[12px] text-faint">{DAYS[di]}</span>
              {row.map((n, hi) => <span key={hi} onMouseEnter={() => setAt([di, hi])} className="h-6 rounded-[5px] bg-sunken" style={n ? { background: `color-mix(in srgb, var(--brand) ${18 + (n / top) * 82}%, var(--sunken))` } : undefined} />)}
            </Fragment>
          ))}
          <span />{Array.from({ length: 24 }, (_, i) => <span key={i} className="text-[11px] text-faint">{i % 6 === 0 ? i : ""}</span>)}
        </div>
      </div>
    </div>
  );
}
