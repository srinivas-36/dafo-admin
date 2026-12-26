"use client";

import { Download, Printer, TrendingDown } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { Bars, HeatGrid, RankBars, StatTiles, type Point, type Rank, type Stat, type Step } from "@/components/chart";
import { useSession } from "@/components/providers";
import { SettingsCard } from "@/components/settings";
import { back, DateRange, iso, nice } from "@/components/dates";
import { Button, Card, Empty, Hint, Loading, PageHead, Problem, Tabs } from "@/components/ui";
import { query, saveFile } from "@/lib/api";
import { count, csvLine, duration, number } from "@/lib/format";
import { useData } from "@/lib/use-data";

type StepRow = { label: string; value: number; of_all: number | null; of_last: number | null; before: number | null };
type Day = { id: number; day: string; joined: number; started: number; accepted: number; talked: number; average: number | null; seconds: number };
type Back = { share: number | null; people: number };
type Report = {
  from: string; to: string; days: number; step: Step; stats?: Stat[]; charts?: { key: string; title: string; points: Point[] }[];
  ranks?: { key: string; title: string; note?: string; ordered?: boolean; rows: Rank[] }[]; grid?: number[][];
  steps?: StepRow[]; biggest_loss?: { from: string; to: string; people: number } | null;
  daily?: Day[]; marks?: number[]; total?: Back[]; groups?: { week: string; students: number; back: Back[] }[];
};
const SECTIONS = [
  { value: "summary", label: "Summary", note: "The key numbers in one place." },
  { value: "daily", label: "Day by day", note: "Every date with who joined, calls started, calls accepted and talking time." },
  { value: "growth", label: "Growth", note: "Who is joining and where they come from." },
  { value: "journey", label: "Journey", note: "How far new students get, and where they stop." },
  { value: "retention", label: "Who comes back", note: "New students who were active again 1, 7 and 30 days later." },
  { value: "matching", label: "Matching", note: "How often a search finds someone, how long it takes and why it does not." },
  { value: "calls", label: "Calls", note: "How long students talk, when, and how it felt." },
  { value: "safety", label: "Safety", note: "Reports over time and how quickly they are handled." },
] as const;
type Section = (typeof SECTIONS)[number]["value"];

/** Everything on the page as one spreadsheet. */
function toCsv(title: string, r: Report) {
  const lines: string[] = [csvLine([`DafoTalk ${title}`, r.from, r.to]), ""];
  if (r.stats) lines.push(csvLine(["Measure", "This period", "Period before", "Unit"]), ...r.stats.map((s) => csvLine([s.label, s.value, s.before, s.unit])), "");
  for (const c of r.charts ?? []) lines.push(csvLine([c.title, `per ${r.step}`]), ...c.points.map((p) => csvLine([p.day, p.value])), "");
  for (const c of r.ranks ?? []) lines.push(csvLine([c.title, "Count"]), ...c.rows.map((x) => csvLine([x.label, x.value])), "");
  if (r.steps) lines.push(csvLine(["Step", "Students", "% of all", "% of step before", "% in period before"]), ...r.steps.map((s) => csvLine([s.label, s.value, s.of_all, s.of_last, s.before])), "");
  if (r.daily) lines.push(csvLine(["Date (UTC)", "Students joined", "Calls started", "Calls accepted", "Calls with talking", "Average length (seconds)", "Total talking time (seconds)"]), ...r.daily.map((d) => csvLine([d.day, d.joined, d.started, d.accepted, d.talked, d.average, d.seconds])), "");
  if (r.groups) lines.push(csvLine(["Joined in week of", "Students", ...r.marks!.map((m) => `Active after ${m} days %`)]), ...r.groups.map((g) => csvLine([g.week, g.students, ...g.back.map((b) => b.share)])), "");
  if (r.grid) lines.push(csvLine(["Calls by hour (UTC)", ...Array.from({ length: 24 }, (_, h) => h)]), ...r.grid.map((row, i) => csvLine([["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i], ...row])));
  return `\ufeff${lines.join("\n")}`;
}

function Analytics() {
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useSession();
  const section = (SECTIONS.find((s) => s.value === params.get("view"))?.value ?? "summary") as Section;
  const from = params.get("from") ?? back(30);
  const to = params.get("to") ?? iso(new Date());
  const info = SECTIONS.find((s) => s.value === section)!;
  const { data, error, loading, reload } = useData<Report>(`analytics/${section}${query({ from, to })}`, 60_000);
  const go = (next: Record<string, string>) => router.replace(`/analytics${query({ view: section, from, to, ...next })}`, { scroll: false });
  const shown = data && !loading ? data : null;
  return (
    <>
      <PageHead title="Analytics" note={info.note}>
        <span className="no-print flex flex-wrap gap-2">
          <Button disabled={!shown} onClick={() => shown && saveFile(new Blob([toCsv(info.label, shown)], { type: "text/csv" }), `dafotalk-${section}-${from}-to-${to}.csv`)}><Download size={16} aria-hidden /> Download</Button>
          <Button aria-label="Print or save as PDF" title="Print or save as PDF" onClick={() => window.print()}><Printer size={17} aria-hidden /></Button>
        </span>
      </PageHead>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={section} onChange={(view) => go({ view })} items={SECTIONS.map(({ value, label }) => ({ value, label }))} />
        <DateRange from={from} to={to} onChange={(f, t) => go({ from: f, to: t })} />
      </div>
      {error && <Problem retry={reload}>{error}</Problem>}
      {!shown && !error && <Card><Loading rows={7} /></Card>}
      {shown && <Body report={shown} section={section} />}
      {shown && <p className="mt-6 text-[13px] text-faint">{nice(shown.from)} to {nice(shown.to)}, {!shown.daily && `compared with the ${shown.days} days before. `}{shown.daily && "newest first. "}This page refreshes every minute. Days and hours are in UTC. &quot;Active&quot; means a student searched or talked, because the app does not record visits.</p>}
      {can("team.manage") && section === "summary" && <div className="no-print mt-6"><SettingsCard groups={["Reports"]} title="Report by email" /></div>}
    </>
  );
}

function Body({ report: r, section }: { report: Report; section: Section }) {
  if (r.daily) return <Daily days={r.daily} />;
  if (r.steps) return <Journey report={r} />;
  if (r.groups) return <Return report={r} />;
  const one = r.charts?.length === 1;
  return (
    <div className="space-y-5">
      {r.stats && <StatTiles stats={r.stats} />}
      <div className={one ? "" : "grid gap-5 lg:grid-cols-2"}>{r.charts?.map((c, i) => <Card key={c.key} title={c.title} note={`Per ${r.step}`} className={!one && r.charts!.length % 2 === 1 && i === 0 ? "lg:col-span-2" : ""}><Bars points={c.points} name={c.title} step={r.step} /></Card>)}</div>
      {r.grid && <Card title="Busiest hours" note="When calls start, in UTC. Good times to look at reports and avoid maintenance."><HeatGrid grid={r.grid} name="calls" /></Card>}
      {r.ranks && <div className="grid gap-5 lg:grid-cols-2">{r.ranks.map((k) => <Card key={k.key} title={k.title} note={k.note}><RankBars rows={k.rows} ordered={k.ordered} /></Card>)}</div>}
      {section === "matching" && !r.stats?.[0].value && <Hint icon={TrendingDown}>No searches in this time. Choose a longer period.</Hint>}
    </div>
  );
}

/** One line per date. The numbers open the students or calls behind them. */
function Daily({ days }: { days: Day[] }) {
  const { can } = useSession();
  const sum = (key: "joined" | "started" | "accepted" | "talked" | "seconds") => days.reduce((n, d) => n + d[key], 0);
  const busy = days.filter((d) => d.joined || d.started);
  const open = (n: number, href: string, label: string) => n && can("users.view") ? <Link href={href} aria-label={label} className="font-bold text-brand-ink hover:underline">{number(n)}</Link> : <span className={n ? "font-bold" : "text-faint"}>{number(n)}</span>;
  const cell = "px-4 py-3 text-right tabular-nums first:pl-6 last:pr-6";
  const line = (label: string, n: number[], total: number) => <tr className="border-b border-line bg-sunken/50 font-extrabold"><th className={`${cell} !text-left`}>{label}</th>{n.map((x, i) => <td key={i} className={cell}>{number(x)}</td>)}<td className={cell} /><td className={`${cell} whitespace-nowrap`}>{duration(total)}</td></tr>;
  if (!busy.length) return <Card><Empty title="Nothing happened on these dates">Choose a longer period.</Empty></Card>;
  return (
    <Card title="Every date" note={can("users.view") ? "Click a number to see the students or calls behind it. Dates where nothing happened are left out." : "Dates where nothing happened are left out."} flush className="overflow-hidden">
      <div className="overflow-x-auto"><table className="w-full">
        <thead><tr className="border-y border-line text-[13px] text-soft">{["Date", "Students joined", "Calls started", "Accepted", "Talked", "Average length", "Talking time"].map((h, i) => <th key={h} scope="col" className={`${cell} font-semibold whitespace-nowrap ${i ? "" : "!text-left"}`}>{h}</th>)}</tr></thead>
        <tbody>
          {line("All dates", [sum("joined"), sum("started"), sum("accepted"), sum("talked")], sum("seconds"))}
          {busy.map((d) => (
            <tr key={d.id} className="border-b border-line last:border-0">
              <th scope="row" className={`${cell} !text-left font-semibold whitespace-nowrap`}>{nice(d.day)}</th>
              <td className={cell}>{open(d.joined, `/users?joined_from=${d.day}&joined_to=${d.day}`, `${count(d.joined, "student")} joined on ${nice(d.day)}`)}</td>
              <td className={cell}>{open(d.started, `/calls?from=${d.day}&to=${d.day}`, `${count(d.started, "call")} started on ${nice(d.day)}`)}</td>
              <td className={cell}>{number(d.accepted)}</td><td className={cell}>{number(d.talked)}</td>
              <td className={`${cell} whitespace-nowrap`}>{d.average === null ? <span className="text-faint">None</span> : duration(d.average)}</td><td className={`${cell} whitespace-nowrap`}>{duration(d.seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </Card>
  );
}

function Journey({ report: r }: { report: Report }) {
  const steps = r.steps!;
  const loss = r.biggest_loss;
  if (!steps[0].value) return <Card><p className="py-10 text-center text-soft">Nobody joined in this time. Choose a longer period.</p></Card>;
  return (
    <div className="space-y-5">
      {loss && <Hint icon={TrendingDown} tone="warn">Most students stop between &quot;{loss.from.toLowerCase()}&quot; and &quot;{loss.to.toLowerCase()}&quot;: {count(loss.people, "student")}.</Hint>}
      <Card title="From sign-up to a second call" note="Students who joined in this time, and how far they have come since">
        <ol className="space-y-5">
          {steps.map((s, i) => (
            <li key={s.label} className="grid items-center gap-x-5 gap-y-1.5 sm:grid-cols-[190px_1fr_200px]">
              <span className="font-bold">{s.label}</span>
              <span className="block h-9 rounded-[10px] bg-sunken"><span className="block h-9 rounded-[10px] bg-brand" style={{ width: `${Math.max(s.value ? 0.6 : 0, s.of_all ?? 0)}%` }} /></span>
              <span className="text-[13.5px] text-soft"><b className="text-lg text-ink">{number(s.value)}</b> {i > 0 && s.of_last !== null && <>{s.of_last}% of the step before</>}{s.before !== null && i > 0 && <span className="block text-[13px] text-faint">{s.of_all}% of all, {s.before}% in the period before</span>}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function Return({ report: r }: { report: Report }) {
  const cell = (b: Back) => <span className="block rounded-lg px-3 py-2 text-center font-semibold tabular-nums" style={b.share === null ? undefined : { background: `color-mix(in srgb, var(--brand) ${Math.min(60, b.share * 0.6)}%, var(--sunken))` }}>{b.share === null ? <span className="text-[13px] font-medium text-faint">Too early</span> : `${b.share}%`}</span>;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 rounded-[18px] border border-line bg-card p-6 sm:grid-cols-3">
        {r.total!.map((b, i) => <div key={r.marks![i]}><p className="font-semibold text-soft">Active after {count(r.marks![i], "day")}</p><p className="text-[34px] leading-tight font-extrabold tracking-tight">{b.share === null ? "Too early" : `${b.share}%`}</p><p className="text-[13px] text-faint">{b.people ? `Of ${count(b.people, "student")} who joined long enough ago` : "Choose a longer period"}</p></div>)}
      </div>
      <Card title="By week they joined" note="Each row is one group of new students. Stronger colour means more of them came back." flush>
        <div className="overflow-x-auto px-6 pb-6">{r.groups!.length ? (
          <table className="w-full min-w-[520px] border-separate border-spacing-1 text-left"><thead><tr className="text-[13px] text-soft"><th className="py-2 font-semibold">Joined in week of</th><th className="font-semibold">Students</th>{r.marks!.map((m) => <th key={m} className="text-center font-semibold">After {count(m, "day")}</th>)}</tr></thead>
            <tbody>{r.groups!.map((g) => <tr key={g.week}><th className="font-semibold">{nice(g.week)}</th><td className="tabular-nums">{number(g.students)}</td>{g.back.map((b, i) => <td key={i}>{cell(b)}</td>)}</tr>)}</tbody></table>
        ) : <p className="py-6 text-soft">Nobody joined in this time.</p>}</div>
      </Card>
    </div>
  );
}

export default function AnalyticsPage() {
  return <Suspense><Analytics /></Suspense>;
}
