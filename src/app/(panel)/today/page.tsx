"use client";

import { ArrowRight, CheckCircle2, Clock, GraduationCap, HeartPulse, Mail, MessageCircle, PartyPopper, ShieldAlert, SlidersHorizontal, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { TwoWeeks, type Point } from "@/components/chart";
import { Picker, type Choice } from "@/components/relation";
import { useCounts } from "@/components/shell";
import { useSession } from "@/components/providers";
import { ActionDialog, Avatar, Badge, Button, Card, Field, IconBox, Loading, PageHead, Problem, type Tone } from "@/components/ui";
import { patch, post, type Person } from "@/lib/api";
import { ago, count, duration, number, when, withoutTitle } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Case = { id: number; title: string; body: string; from: Person; about: Person; active: boolean | null; at: string; source: string; earlier: number };
type Task =
  | { kind: "safety" | "support"; case: Case } | { kind: "safety_more" | "support_more"; count: number }
  | { kind: "health"; key: string; label: string; detail: string; urgent: boolean } | { kind: "signup"; domain: string; people: number }
  | { kind: "matching"; now: number; before: number; change: { label: string; from: unknown; to: unknown; at: string; by: string } | null }
  | { kind: "email"; id: number; subject: string; detail: string };
type Overview = { metrics: { key: string; label: string; points: Point[]; total: number; previous: number }[]; health: { key: string; label: string; ok: boolean; detail: string }[] };
type Live = { searching: number; calls_open: number; calls: { people: Person[] }[]; searches: { student: Person }[] };

const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

export default function TodayPage() {
  const { member, can } = useSession();
  const { data, error, reload } = useData<{ tasks: Task[] }>("today", 60_000);
  const tasks = data?.tasks ?? [];
  const lead = tasks[0]?.kind === "safety" ? (tasks[0] as { case: Case }).case : null;
  const rest = lead ? tasks.slice(1) : tasks;
  const hour = new Date().getHours();
  const hello = `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${member?.name.split(" ")[0]}`;
  const side = can("live.view") || can("overview.view");
  return (
    <>
      <PageHead title={hello} note={!data ? "Checking what needs you" : !tasks.length ? "Nothing needs you right now." : `${tasks.length === 1 ? "1 thing needs" : `${tasks.length} things need`} you.${lead ? " The first one is urgent." : ""}`} />
      {error && <div className="mb-5"><Problem retry={reload}>{error}</Problem></div>}
      <div className={side ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]" : ""}>
        <div className="min-w-0 space-y-5">
          {!data && !error && <Card><Loading /></Card>}
          {lead && <Lead key={lead.id} item={lead} done={reload} />}
          {rest.length > 0 && <Card title={lead ? "Then these" : "Do these next"} flush><ul>{rest.map((t, i) => <TaskRow key={`${t.kind}${"case" in t ? t.case.id : i}`} task={t} done={reload} />)}</ul></Card>}
          {data && !tasks.length && <Card><div className="flex flex-col items-center py-14 text-center"><IconBox icon={PartyPopper} tone="good" size={64} /><p className="mt-5 text-xl font-bold">All caught up</p><p className="mt-1 text-soft">New reports, messages and problems appear here by themselves.</p></div></Card>}
          {can("analytics.view") && <Link href="/analytics" className="flex items-center gap-4 rounded-[18px] border border-line bg-card p-5 hover:border-brand/50"><div className="flex-1"><p className="font-bold">See the full numbers</p><p className="text-soft">Growth, matching, calls, safety and who comes back.</p></div><ArrowRight size={20} className="text-soft" aria-hidden /></Link>}
        </div>
        {side && <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">{can("overview.view") && <SoFar />}{can("live.view") && <RightNow />}{can("overview.view") && <Week />}</div>}
      </div>
    </>
  );
}

function Lead({ item: c, done }: { item: Case; done: () => void }) {
  const { can, toast } = useSession();
  const { refresh } = useCounts();
  const [closing, setClosing] = useState<"suspend" | "none" | null>(null);
  const finish = () => { done(); refresh(); };
  const path = `inbox/safety/${c.id}`;
  return (
    <section className="rounded-[18px] border border-bad/35 bg-card p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3.5">
        {c.about ? <Avatar name={c.about.username} photo={c.about.photo} size={52} /> : <IconBox icon={ShieldAlert} tone="bad" size={52} />}
        <div className="min-w-0 flex-1"><h2 className="text-lg font-bold break-words">{c.about ? <>Report about <Link className="hover:underline" href={`/users/${c.about.id}`}>{c.about.username}</Link></> : c.title}</h2><p className="text-soft">{c.from ? `From ${c.from.username}, ` : ""}{ago(c.at).toLowerCase()}</p></div>
        <Badge tone="bad">{c.earlier ? `Safety, ${nth(c.earlier + 1)} report` : "Safety"}</Badge>
      </div>
      <div className="rounded-[14px] bg-sunken px-5 py-4 text-base">
        <p className="font-bold">{c.title}</p>{withoutTitle(c.body, c.title) && <p className="mt-1 break-words whitespace-pre-wrap">{withoutTitle(c.body, c.title)}</p>}
      </div>
      {c.earlier > 0 && <p className="mt-3.5 flex items-center gap-2 text-soft"><Clock size={16} aria-hidden />{c.about?.username} was reported {c.earlier === 1 ? "once" : `${c.earlier} times`} before.</p>}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {can("safety.act") && can("users.suspend") && c.about && c.active && <Button look="main" onClick={() => setClosing("suspend")}>Suspend 7 days and close</Button>}
        {can("safety.act") && <Button onClick={() => setClosing("none")}>Close, no action</Button>}
        <Link href={`/safety?case=${c.id}`} className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 font-bold hover:bg-sunken">See everything</Link>
      </div>
      {closing && <ActionDialog title={closing === "suspend" ? `Suspend ${c.about?.username} for 7 days?` : "Close without action?"} button={closing === "suspend" ? "Suspend and close" : "Close"} danger={closing === "suspend"} reasonLabel="Closing note for the team"
        explain={closing === "suspend" ? "Their call ends, they are signed out, and this case is closed." : "The case is closed and nothing happens to the student. You can open it again."} onClose={() => setClosing(null)}
        run={async (note) => { await patch(path, closing === "suspend" ? { suspend_days: 7, note } : { status: "dismissed", note }); toast("Closed"); finish(); }} />}
    </section>
  );
}

function TaskRow({ task: t, done }: { task: Task; done: () => void }) {
  const [adding, setAdding] = useState(false);
  const { can } = useSession();
  let icon: LucideIcon = TriangleAlert, tone: Tone = "warn", title = "", note = "", at = "", button: ReactNode = null;
  const go = (href: string, text: string) => <Link href={href} className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 font-bold whitespace-nowrap hover:bg-sunken">{text}</Link>;
  if (t.kind === "safety") { icon = ShieldAlert; tone = "bad"; title = t.case.about ? `Report about ${t.case.about.username}` : t.case.title; note = t.case.title; at = ago(t.case.at); button = go(`/safety?case=${t.case.id}`, "Open"); }
  if (t.kind === "support") { icon = MessageCircle; tone = "brand"; title = t.case.title; note = t.case.body; at = ago(t.case.at); button = go(`/support?case=${t.case.id}`, "Reply"); }
  if (t.kind === "safety_more") { icon = ShieldAlert; tone = "bad"; title = `${count(t.count, "more safety case")}`; note = "Oldest first"; button = go("/safety", "Open all"); }
  if (t.kind === "support_more") { icon = MessageCircle; tone = "brand"; title = `${count(t.count, "more message")}`; note = "Oldest first"; button = go("/support", "Open all"); }
  if (t.kind === "health") { icon = HeartPulse; tone = t.urgent ? "bad" : "warn"; title = `Check this: ${t.label.toLowerCase()}`; note = t.detail; button = t.key === "backup" && can("backups.view") ? go("/backups", "Look closer") : t.key === "matching" ? go("/live", "Look closer") : null; }
  if (t.kind === "signup") { icon = GraduationCap; title = `${t.people} students could not sign up`; note = `They use @${t.domain}, which is not on your list`; button = can("lookup.edit") ? <Button onClick={() => setAdding(true)}>Add this school</Button> : null; }
  if (t.kind === "matching") { icon = SlidersHorizontal; title = "Fewer matches than usual"; note = `${t.now}% of searches found someone this week, ${t.before}% the week before.${t.change ? ` ${t.change.label} changed from ${t.change.from} to ${t.change.to} on ${when(t.change.at)}.` : ""}`; button = go("/matching", "Look closer"); }
  if (t.kind === "email") { icon = Mail; tone = "bad"; title = `"${t.subject}" is not going out`; note = t.detail; button = go(`/messages/${t.id}`, "Open"); }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-6 py-4">
      <IconBox icon={icon} tone={tone} />
      <div className="min-w-0 flex-1 basis-44"><p className="text-[15.5px] font-bold break-words">{title}</p><p className="line-clamp-2 text-soft">{note}</p></div>
      {at && <span className="hidden text-[13px] text-faint sm:block">{at}</span>}{button}
      {adding && t.kind === "signup" && <AddDomain domain={t.domain} close={() => setAdding(false)} done={done} />}
    </li>
  );
}

function AddDomain({ domain, close, done }: { domain: string; close: () => void; done: () => void }) {
  const { toast } = useSession();
  const [school, setSchool] = useState<Choice[]>([]);
  return (
    <ActionDialog title={`Allow @${domain}?`} button="Allow sign-ups" reason={false} explain="First check that this address really belongs to a school. Students with it can then sign up straight away." onClose={close}
      extra={<Field label="Which university is it?" help="Not in the list? Add it under Product, Lists, Universities first.">{(id) => <Picker id={id} source="universities" value={school} onChange={setSchool} />}</Field>}
      run={async () => {
        if (!school[0]) throw new Error("Choose a university.");
        await post("lookup/email-domains", { domain, university: school[0].id, is_active: true });
        toast(`@${domain} can sign up now`);
        done();
      }} />
  );
}

type Today = { day: string; joined: number; started: number; accepted: number; talked: number; average: number | null };
function SoFar() {
  const { can } = useSession();
  const { data: d } = useData<Today>("so-far", 15_000);
  const row = (label: string, value: string, href?: string) => {
    const inner = <><span className="text-soft">{label}</span><b className="text-lg tabular-nums">{value}</b></>;
    const look = "flex items-baseline justify-between gap-3 py-1.5";
    return href && can("users.view") ? <Link key={label} href={href} className={`${look} hover:underline`}>{inner}</Link> : <div key={label} className={look}>{inner}</div>;
  };
  return (
    <Card title="Today so far" note="Updates by itself. The day starts at 00:00 UTC.">
      {!d ? <Loading rows={3} /> : <div>
        {row("Students joined", number(d.joined), `/users?joined_from=${d.day}&joined_to=${d.day}`)}
        {row("Calls started", number(d.started), `/calls?from=${d.day}&to=${d.day}`)}
        {row("Calls accepted", number(d.accepted))}
        {row("Average length", d.average === null ? "None yet" : duration(d.average))}
        {can("analytics.view") && <Link href="/analytics?view=daily" className="mt-2 inline-block font-bold text-brand-ink hover:underline">See every date</Link>}
      </div>}
    </Card>
  );
}

function RightNow() {
  const { data } = useData<Live>("live", 10_000);
  const people = data ? [...data.calls.flatMap((c) => c.people), ...data.searches.map((s) => s.student)].filter((p) => !!p) : [];
  return (
    <Card title="Right now" action={<Badge tone="good">Live</Badge>}>
      {!data ? <Loading rows={2} /> : (
        <Link href="/live" className="block">
          <div className="flex gap-7">{[[data.calls_open, data.calls_open === 1 ? "call" : "calls"], [data.searching, "searching"]].map(([n, l]) => <div key={l}><b className="text-[38px] leading-none font-extrabold tracking-tight">{number(n as number)}</b><p className="text-soft">{l}</p></div>)}</div>
          {people.length > 0 && <div className="mt-3 flex pl-2">{people.slice(0, 8).map((p, i) => <span key={`${p.id}${i}`} title={p.username} className="-ml-2 rounded-full border-2 border-card"><Avatar name={p.username} photo={p.photo} size={34} /></span>)}</div>}
        </Link>
      )}
    </Card>
  );
}

function Week() {
  const { data } = useData<Overview>("overview?days=14", 60_000);
  const calls = data?.metrics.find((m) => m.key === "calls");
  const sum = (points: Point[]) => points.reduce((n, p) => n + p.value, 0);
  const now = calls ? sum(calls.points.slice(-7)) : 0;
  const before = calls ? sum(calls.points.slice(0, 7)) : 0;
  const gap = before ? Math.round(((now - before) / before) * 100) : null;
  const bad = data?.health.filter((h) => !h.ok) ?? [];
  return (
    <>
      <Card title="Last 7 days">
        {!calls ? <Loading rows={2} /> : <><p className="mb-4 text-soft"><b className="text-ink">{count(now, "call")}</b>{gap === null ? "." : gap === 0 ? ", the same as the week before." : `, ${Math.abs(gap)}% ${gap > 0 ? "more" : "fewer"} than the week before.`}</p><TwoWeeks points={calls.points} name="Calls" /></>}
      </Card>
      {data && <Card><p className="flex items-center gap-2 font-bold">{bad.length ? <TriangleAlert size={18} className="text-warn" aria-hidden /> : <CheckCircle2 size={18} className="text-good" aria-hidden />}{bad.length ? `${count(bad.length, "part")} need${bad.length === 1 ? "s" : ""} attention` : "Everything is running"}</p>
        <ul className="mt-2.5 space-y-1.5 text-[13.5px]">{data.health.map((h) => <li key={h.key} className="flex gap-2"><span className={h.ok ? "text-good" : "text-warn"} aria-hidden>●</span><span className="min-w-0"><b className="font-semibold">{h.label}</b>{!h.ok && <span className="text-soft"> has a problem</span>}</span></li>)}</ul></Card>}
    </>
  );
}
