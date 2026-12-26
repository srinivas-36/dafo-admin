"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RankBars } from "@/components/chart";
import { useSession } from "@/components/providers";
import { SettingsCard, type Setting } from "@/components/settings";
import { Badge, Button, Card, Dialog, Empty, Loading, PageHead, Pager, PersonLink, Problem, Select, Table, type Tone } from "@/components/ui";
import { patch, query, type Page, type Person } from "@/lib/api";
import { count, duration, number, when } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

type Row = { id: number; student: Person; matched_with: Person; status: string; status_label: string; at: string; seconds_to_match: number | null };
type Detail = Row & { topics: string[]; minimum: number; maximum: number; excluded: { label: string; value: number }[]; candidates: { id: number; student: Person; rank: number | null; score: number; status: string; alerted: string | null; why: string[]; parts: Record<string, number> }[] };
const tone = (s: string): Tone => s === "connected" ? "good" : s === "expired" || s === "failed" ? "warn" : "plain";

function Matching() {
  const router = useRouter();
  const opened = useSearchParams().get("request");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useData<Page<Row>>(`matches${query({ status, page })}`);
  return (
    <>
      <PageHead title="Matching" note="Tune how students are matched, and see why a match did or did not happen." />
      <div className="space-y-5">
        <Tuner />
        <Card title="Recent searches" flush action={<Select aria-label="Status" className="!w-48" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Every result</option><option value="connected">Matched</option><option value="expired">Nobody found in time</option><option value="cancelled">Cancelled</option></Select>}>
          <Table rows={data?.results} error={error} loading={loading} retry={reload} onOpen={(r) => router.replace(`/matching?request=${r.id}`, { scroll: false })} empty={<Empty title="No searches yet" />}
            columns={[
              { head: "Student", cell: (r) => <PersonLink person={r.student} link={false} /> },
              { head: "Matched with", cell: (r) => <PersonLink person={r.matched_with} /> },
              { head: "Time to match", cell: (r) => r.seconds_to_match === null ? <span className="text-faint">No match</span> : duration(r.seconds_to_match) },
              { head: "When", cell: (r) => <span className="whitespace-nowrap text-soft">{when(r.at)}</span> },
              { head: "Result", cell: (r) => <Badge tone={tone(r.status)}>{r.status_label}</Badge> },
            ]} />
          {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
        </Card>
        <SettingsCard groups={["Matching"]} skip={[QUALITY, LIMIT]} title="Other rules" note="Changes apply to the real app. You can always reset to normal." />
      </div>
      {opened && <Explain key={opened} id={opened} close={() => router.replace("/matching", { scroll: false })} />}
    </>
  );
}

function Explain({ id, close }: { id: string; close: () => void }) {
  const { data: m, error } = useData<Detail>(`matches/${id}`);
  return (
    <Dialog side title={m ? `Search by ${m.student?.username}` : "Loading"} onClose={close}>
      {error ? <Problem>{error}</Problem> : !m ? <Loading /> : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2"><Badge tone={tone(m.status)}>{m.status_label}</Badge><span className="text-soft">{when(m.at)}</span></div>
          {m.topics.length > 0 && <p><b>Chosen:</b> {m.topics.join(", ")}</p>}
          <section>
            <h3 className="font-bold">Best candidates</h3>
            <p className="mb-3 text-[13px] text-soft">A score needs {m.minimum} of {m.maximum} points to count.</p>
            {m.candidates.length ? <ol className="space-y-3">{m.candidates.map((c) => (
              <li key={c.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center gap-2"><div className="flex-1"><PersonLink person={c.student} /></div><Badge tone={c.student?.id === m.matched_with?.id ? "good" : "plain"}>{c.status}</Badge><b className="tabular-nums">{c.score}</b></div>
                <p className="mt-2 text-[13px] text-soft">{Object.entries(c.parts).map(([k, v]) => `${k} ${v}`).join(", ")}</p>
                {c.why.length > 0 && <p className="mt-1 text-[13px]">{c.why.join(". ")}</p>}
              </li>
            ))}</ol> : <p className="text-soft">Nobody qualified.</p>}
          </section>
          {m.excluded.length > 0 && <section><h3 className="mb-3 font-bold">Why others were left out</h3><RankBars rows={m.excluded} /></section>}
        </div>
      )}
    </Dialog>
  );
}

const QUALITY = "matching.quality_baseline_ratio";
const LIMIT = "matching.request_ttl_seconds";
type Preview = { days: number; searches: number; enough: boolean; could_now: number | null; could_new: number | null; found: number; kept: number; score_now: number | null; score_new: number | null };

/** The two rules that matter most, with what they would have done to the last two weeks of searches. */
function Tuner() {
  const { data, error, reload } = useData<Setting[]>("settings");
  const quality = data?.find((s) => s.key === QUALITY);
  const limit = data?.find((s) => s.key === LIMIT);
  if (error) return <Problem retry={reload}>{error}</Problem>;
  if (!data) return <Card><Loading /></Card>;
  if (!quality || !limit) return null;
  return <Sliders key={`${quality.value}:${limit.value}`} quality={quality} limit={limit} saved={reload} />;
}

function Sliders({ quality, limit, saved }: { quality: Setting; limit: Setting; saved: () => void }) {
  const { toast } = useSession();
  const [minimum, setMinimum] = useState(Number(quality.value));
  const [seconds, setSeconds] = useState(Number(limit.value));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const late = useDebounced(`minimum=${minimum}&limit=${seconds}`, 250);
  const { data: p } = useData<Preview>(`matching-preview?${late}`);
  const dirty = minimum !== Number(quality.value) || seconds !== Number(limit.value);
  const normal = minimum === Number(quality.default) && seconds === Number(limit.default);
  const edit = quality.can_edit && limit.can_edit;
  async function save() {
    setBusy(true);
    setError("");
    try {
      if (minimum !== Number(quality.value)) await patch("settings", { key: QUALITY, value: minimum });
      if (seconds !== Number(limit.value)) await patch("settings", { key: LIMIT, value: seconds });
      toast("Saved. It is in use within 5 seconds.");
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
    saved();
  }
  const slider = (s: Setting, value: number, set: (n: number) => void, step: number, shown: string, low: string, high: string) => (
    <div>
      <div className="flex items-baseline justify-between gap-3"><label htmlFor={s.key} className="font-bold">{s.label}</label><b className="text-xl tabular-nums">{shown}</b></div>
      <input id={s.key} type="range" min={s.min} max={s.max} step={step} disabled={!edit} value={value} aria-valuetext={shown} onChange={(e) => set(Number(e.target.value))} className="slider mt-3 w-full" style={{ "--at": `${((value - s.min!) / (s.max! - s.min!)) * 100}%` } as React.CSSProperties} />
      <div className="flex justify-between text-[13px] text-faint"><span>{low}</span><span>{high}</span></div>
    </div>
  );
  const row = (label: string, now: string, next: string) => <tr className="border-t border-line"><th className="py-3 pr-3 font-medium text-soft">{label}</th><td className="py-3 pr-3 font-semibold tabular-nums">{now}</td>{dirty && <td className="py-3 text-lg font-extrabold tabular-nums">{next}</td>}</tr>;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Match rules" note="Move a slider to see what would change. Nothing happens until you save.">
        <div className="space-y-7">
          {slider(quality, minimum, setMinimum, 1, `${minimum}%`, "More matches", "Better matches")}
          {slider(limit, seconds, setSeconds, 30, duration(seconds), "Shorter wait", "More time to find someone")}
          {error && <Problem>{error}</Problem>}
          {edit && <div className="flex flex-wrap gap-2.5"><Button look="main" busy={busy} disabled={!dirty} onClick={() => void save()}>Save</Button>{dirty && <Button onClick={() => { setMinimum(Number(quality.value)); setSeconds(Number(limit.value)); }}>Cancel</Button>}{!normal && <Button look="quiet" onClick={() => { setMinimum(Number(quality.default)); setSeconds(Number(limit.default)); }}>Set to normal</Button>}</div>}
        </div>
      </Card>
      <Card title={dirty ? "If you save this" : "With the rules now"} note={p ? `Checked against ${count(p.searches, "search", "searches")} from the last ${p.days} days` : "Working it out"}>
        {!p ? <Loading rows={3} /> : !p.searches ? <p className="text-soft">There are no finished searches to check against yet.</p> : <>
          <table className="w-full text-left"><thead><tr className="text-[13px] text-faint"><td /><th className="pb-2 font-semibold">Now</th>{dirty && <th className="pb-2 font-semibold">New</th>}</tr></thead><tbody>
            {row("Searches with a good enough match", `${p.could_now ?? 0}%`, `${p.could_new ?? 0}%`)}
            {row(dirty ? "Matches that would still happen" : "Matches made", number(p.found), number(p.kept))}
            {row("Average match quality", p.score_now === null ? "No data" : `${p.score_now}%`, p.score_new === null ? "No data" : `${p.score_new}%`)}
          </tbody></table>
          <p className="mt-4 text-[13px] text-faint">{p.enough ? "" : "Few searches, so treat this as a rough guide. "}An estimate from stored scores. It cannot know who would have answered.</p>
        </>}
      </Card>
    </div>
  );
}

export default function MatchingPage() {
  return <Suspense><Matching /></Suspense>;
}
