"use client";

import { MicOff, ShieldAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { back, DateRange, iso, nice } from "@/components/dates";
import { Badge, Card, Dialog, Empty, Hint, Loading, PageHead, Pager, PersonLink, Problem, SearchBox, Select, Table, Tabs, type Tone } from "@/components/ui";
import { query, type Page, type Person } from "@/lib/api";
import { count, duration, number, when } from "@/lib/format";
import { useData, useDebounced, useNow } from "@/lib/use-data";

type State = "searching" | "connecting" | "talking" | "talked" | "dropped" | "missed" | "nobody" | "cancelled";
type Choice = { group: string; name: string };
type Row = { id: number; started_by: Person; accepted_by: Person; choices: Choice[]; at: string; accepted_at: string | null; wait: number | null; talk_from: string | null; ended_at: string | null; seconds: number | null; state: State; result: string; why: string };
type List = Page<Row> & { recording_on: boolean; totals: { started: number; accepted: number; talked: number; now: number; average: number | null; total: number } };
type Side = (NonNullable<Person> & { about: string; device: string }) | null;
type Detail = Row & { starter: Side; accepter: Side; alerted: number; conversation: number | null; feedback?: { from: Person; feeling: string; again: string; safe: string; note: string }[] };

const TONES: Record<State, Tone> = { searching: "brand", connecting: "brand", talking: "good", talked: "good", dropped: "bad", missed: "warn", nobody: "warn", cancelled: "plain" };
const RESULTS = [["", "All"], ["now", "Happening now"], ["talked", "Talked"], ["dropped", "Dropped or never joined"], ["nobody", "Nobody accepted"], ["cancelled", "Cancelled"]] as const;

/** Counts up by itself while the students are still talking. */
function Length({ row, now }: { row: Row; now: number }) {
  if (!row.talk_from) return <span className="text-faint">No talk</span>;
  const seconds = row.ended_at ? row.seconds ?? 0 : (now - new Date(row.talk_from).getTime()) / 1000;
  return <b className="whitespace-nowrap tabular-nums">{duration(seconds)}</b>;
}

function Calls() {
  const params = useSearchParams();
  const router = useRouter();
  const from = params.get("from") ?? back(30);
  const to = params.get("to") ?? iso(new Date());
  const result = params.get("result") ?? "";
  const role = params.get("role") ?? "";
  const open = params.get("call");
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [page, setPage] = useState(1);
  const late = useDebounced(search.trim());
  const now = useNow();
  const { data, error, loading, reload } = useData<List>(`calls${query({ from, to, result, role, search: late, page })}`, 5000);
  const go = (next: Record<string, string>) => {
    if (!("call" in next)) setPage(1);
    router.replace(`/calls${query({ from, to, result, role, search: search.trim(), call: open ?? "", ...next })}`, { scroll: false });
  };
  const t = data?.totals;
  const share = (n: number) => (t?.started ? `${Math.round((n / t.started) * 100)}% of calls started` : "");
  return (
    <>
      <PageHead title="Calls" note="Who started each call, who accepted, what they chose and how long they talked.">
        <Badge tone={error ? "bad" : "good"}>{error ? "Not updating" : "Updates every 5 seconds"}</Badge>
      </PageHead>
      {data?.recording_on && <div className="mb-5"><Hint icon={ShieldAlert} tone="bad">Call recording is switched on for this server. Ask your developer to set CALL_RECORDING_ENABLED to false.</Hint></div>}
      <div className="space-y-5">
        <DateRange today from={from} to={to} onChange={(f, u) => go({ from: f, to: u })} />
        <dl className="grid grid-cols-2 gap-x-6 gap-y-7 rounded-[18px] border border-line bg-card p-6 lg:grid-cols-4">
          {([["Calls started", t && number(t.started), t?.now ? `${number(t.now)} happening now` : ""], ["Accepted", t && number(t.accepted), t ? share(t.accepted) : ""],
            ["Average length", t && (t.average === null ? "No data" : duration(t.average)), "Finished calls"], ["Total talking time", t && duration(t.total), t ? `${count(t.talked, "call")} with talking` : ""]] as const).map(([label, value, note]) => (
            <div key={label} className="min-w-0"><dt className="font-semibold text-soft">{label}</dt><dd><span className="block text-[27px] leading-tight font-extrabold tracking-tight tabular-nums sm:text-[34px]">{value ?? "…"}</span><span className="block min-h-5 text-[13px] text-faint">{note}</span></dd></div>
          ))}
        </dl>
        <Card flush className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2.5 px-6 py-5">
            <Tabs value={result} onChange={(next) => go({ result: next })} items={RESULTS.map(([value, label]) => ({ value, label }))} />
            <div className="flex w-full flex-wrap gap-2.5 sm:ml-auto sm:w-auto">
              <SearchBox placeholder="Student name" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
              <Select aria-label="Which side" className="sm:!w-56" value={role} onChange={(e) => go({ role: e.target.value })}><option value="">Started or accepted</option><option value="starter">Started the call</option><option value="accepter">Accepted the call</option></Select>
            </div>
          </div>
          <Table rows={data?.results} error={data ? undefined : error} loading={loading} retry={reload} onOpen={(r) => go({ call: String(r.id) })}
            empty={<Empty title="No calls here">Choose other dates or another result. New calls appear by themselves.</Empty>}
            columns={[
              { head: "Started by", cell: (r) => <PersonLink person={r.started_by} link={false} /> },
              { head: "Accepted by", cell: (r) => <PersonLink person={r.accepted_by} /> },
              { head: "What they chose", cell: (r) => <Chosen choices={r.choices} /> },
              { head: "Started", cell: (r) => <span className="whitespace-nowrap text-soft">{when(r.at)}</span> },
              { head: "Length", cell: (r) => <Length row={r} now={now} /> },
              { head: "Result", cell: (r) => <Badge tone={TONES[r.state]}>{r.result}</Badge> },
            ]} />
          {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
        </Card>
        <p className="flex items-start gap-2 text-[13px] text-faint">{data && !data.recording_on && <MicOff size={16} className="mt-0.5 shrink-0" aria-hidden />}<span>{data && !data.recording_on && "Call recording is off. This page shows times and choices, never what was said. "}{from === to ? nice(from) : `${nice(from)} to ${nice(to)}`}, days in UTC. Times are in your own time zone. Length runs from the first student joining until the call ends.</span></p>
      </div>
      {open && <Story key={open} id={open} now={now} close={() => go({ call: "" })} />}
    </>
  );
}

function Chosen({ choices }: { choices: Choice[] }) {
  if (!choices.length) return <span className="text-faint">Nothing chosen</span>;
  return <span className="flex max-w-80 min-w-40 flex-wrap gap-1">{choices.slice(0, 3).map((c) => <span key={c.name} title={c.group} className="rounded-full bg-sunken px-2.5 py-0.5 text-[12.5px] font-semibold">{c.name}</span>)}{choices.length > 3 && <span className="px-1 text-[12.5px] leading-6 text-soft">{choices.length - 3} more</span>}</span>;
}

function Story({ id, now, close }: { id: string; now: number; close: () => void }) {
  const { data: c, error } = useData<Detail>(`calls/${id}`, 5000);
  const groups = [...new Set(c?.choices.map((x) => x.group))];
  const side = (label: string, who: Side) => (
    <div className="min-w-0 rounded-[14px] border border-line p-4"><p className="mb-2 text-[13px] text-soft">{label}</p><PersonLink person={who} size={40} />{who && <p className="mt-2 text-[13px] break-words text-soft">{[who.about, who.device && `On the ${who.device.toLowerCase()}`].filter(Boolean).join(". ")}</p>}</div>
  );
  const steps: [string, string | null | undefined, ReactNode][] = c ? [
    ["Started the call", c.at, c.alerted ? `${count(c.alerted, "student was", "students were")} asked` : "Nobody was asked yet"],
    ["Accepted", c.accepted_at, c.wait !== null ? `After ${duration(c.wait)}` : ""],
    ["First student joined", c.talk_from, "Length is counted from here"],
    ["Ended", c.ended_at, c.why],
  ] : [];
  return (
    <Dialog side title="One call" onClose={close}>
      {error && !c ? <Problem>{error}</Problem> : !c ? <Loading /> : (
        <div className="min-w-0 space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3"><Badge tone={TONES[c.state]}>{c.result}</Badge><span className="text-2xl"><Length row={c} now={now} /></span></div>
          <div className="grid gap-3 sm:grid-cols-2">{side("Started by", c.starter)}{side("Accepted by", c.accepter)}</div>
          <section>
            <h3 className="mb-3 font-bold">What {c.started_by?.username} chose</h3>
            {groups.length ? <dl className="space-y-3">{groups.map((g) => <div key={g}><dt className="text-[13px] text-soft">{g}</dt><dd className="mt-1 flex flex-wrap gap-1.5">{c.choices.filter((x) => x.group === g).map((x) => <Badge key={x.name} tone="brand">{x.name}</Badge>)}</dd></div>)}</dl> : <p className="text-soft">Nothing was chosen.</p>}
          </section>
          <section>
            <h3 className="mb-3 font-bold">What happened</h3>
            <ol className="space-y-3">{steps.filter(([, at]) => at).map(([label, at, note]) => <li key={label} className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-semibold">{label}{note && <span className="block text-[13px] font-medium text-soft">{note}</span>}</span><time className="text-[13px] text-soft" dateTime={at!}>{when(at)}</time></li>)}</ol>
          </section>
          {c.feedback && <section>
            <h3 className="mb-3 font-bold">How they felt after</h3>
            {c.feedback.length ? <ul className="space-y-3">{c.feedback.map((f) => <li key={f.from?.id} className="rounded-xl border border-line p-3"><PersonLink person={f.from} /><p className="mt-2 text-[13.5px] text-soft">{[f.feeling && `Felt ${f.feeling}`, f.again && `Talk again: ${f.again}`, f.safe && `Felt safe: ${f.safe}`].filter(Boolean).join(". ")}</p>{f.note && <p className="mt-1 break-words whitespace-pre-wrap">{f.note}</p>}</li>)}</ul> : <p className="text-soft">Neither student left feedback.</p>}
          </section>}
        </div>
      )}
    </Dialog>
  );
}

export default function CallsPage() {
  return <Suspense><Calls /></Suspense>;
}
