"use client";

import { ArrowLeft, Clock, Phone, PhoneOff, Scale, Settings2, ShieldBan, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SuspendDialog, Tags, type Tag } from "@/components/people";
import { useCounts } from "@/components/shell";
import { useSession } from "@/components/providers";
import { ActionDialog, Area, Avatar, Badge, Button, Card, Dialog, Empty, Field, Hint, Input, Loading, PageHead, Pager, Problem, SearchBox, Select, Tabs, type Tone } from "@/components/ui";
import { patch, post, query, remove, type Page, type Person } from "@/lib/api";
import { ago, count, duration, when, withoutTitle } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

type Status = "open" | "in_review" | "resolved" | "dismissed";
type Row = { id: number; source: string; title: string; status: Status; from: Person; about: Person; assignee: { id: number; name: string } | null; received: string; closed: string | null };
type Saved = { id: number; author: string; body: string; at: string };
type Context = {
  id: number; username: string; display_name: string; university: string | null; country: string | null; joined: string; is_active: boolean; photo: string | null; tags?: Tag[]; calls: number; dropped: number; blocked_by: number; suspensions: number;
  earlier: { id: number; title: string; status: string; at: string }[]; similar: { cases: number; suspended: number } | null; call: { id: number; seconds: number; reason: string; at: string } | null;
};
type Case = Row & { body: string; sender: string; reports_about: number; about_active: boolean | null; notes: Saved[]; replies: Saved[]; can_reply: boolean; context: Context | null; team: { id: number; name: string }[] };
type Template = { id: number; title: string; body: string };
const STATUS: Record<Status, [string, Tone]> = { open: ["New", "bad"], in_review: ["In review", "warn"], resolved: ["Resolved", "good"], dismissed: ["No action needed", "plain"] };
const Key = ({ children }: { children: string }) => <kbd aria-hidden className="hidden rounded-md bg-current/10 px-1.5 font-sans text-xs font-semibold opacity-70 lg:inline">{children}</kbd>;

export function Inbox({ queue, title, note }: { queue: "safety" | "support"; title: string; note: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useSession();
  const { refresh } = useCounts();
  const asked = params.get("case");
  const [view, setView] = useState("waiting");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [answers, setAnswers] = useState(false);
  const late = useDebounced(search.trim());
  const { data, error, loading, reload } = useData<Page<Row>>(`inbox/${queue}${query({ status: view, search: late, page })}`, 30_000);
  const rows = data?.results ?? [];
  const open = (id?: number) => router.replace(id ? `/${queue}?case=${id}` : `/${queue}`, { scroll: false });
  // On a wide screen the first case is always open, so there is nothing to click.
  const id = asked ?? (rows[0] ? String(rows[0].id) : null);
  function closed(done: string) {
    const at = rows.findIndex((r) => String(r.id) === done);
    const next = view === "waiting" || view === "mine" ? rows[at + 1] ?? rows[at - 1] : undefined;
    reload();
    refresh();
    if (view === "waiting" || view === "mine") open(next?.id);
  }
  return (
    <>
      <PageHead title={title} note={note}>{can(`${queue}.act`) && <Button onClick={() => setAnswers(true)}><Settings2 size={16} aria-hidden /> Ready-made answers</Button>}</PageHead>
      <div className={`mb-4 flex-wrap items-center justify-between gap-3 ${asked ? "hidden lg:flex" : "flex"}`}>
        <Tabs value={view} onChange={(v) => { setView(v); setPage(1); open(); }} items={[{ value: "waiting", label: "Waiting" }, { value: "mine", label: "Mine" }, { value: "closed", label: "Closed" }, { value: "all", label: "All" }]} />
        <SearchBox placeholder="Search text or username" value={search} onChange={(v) => { setSearch(v); setPage(1); if (asked) open(); }} />
      </div>
      {error && <Problem retry={reload}>{error}</Problem>}
      {!data && !error && <Card><Loading /></Card>}
      {data && !rows.length && !asked && <Card><Empty title={view === "waiting" && !late ? "All caught up" : "Nothing here"}>{view === "waiting" && !late ? "New items appear here by themselves." : "Try another tab or search."}</Empty></Card>}
      {data && (rows.length > 0 || asked) && (
        <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)] min-[1380px]:grid-cols-[250px_minmax(0,1fr)_270px]">
          <section aria-label="Cases" className={`min-w-0 overflow-hidden rounded-[18px] border border-line bg-card ${asked ? "hidden lg:block" : ""} ${loading ? "opacity-60" : ""}`}>
            <ul className="lg:max-h-[calc(100vh-280px)] lg:overflow-y-auto">{rows.map((r) => {
              const who = queue === "safety" ? r.about : r.from;
              const on = String(r.id) === id;
              return <li key={r.id} className="border-b border-line last:border-0"><button type="button" aria-current={on ? "true" : undefined} onClick={() => open(r.id)} className={`flex w-full items-start gap-3 px-4 py-3.5 text-left ${on ? "lg:bg-brand-soft" : "hover:bg-sunken/60"}`}>
                <Avatar name={who?.username ?? "?"} photo={who?.photo} size={38} />
                <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><b className="flex-1 truncate">{who?.username ?? (queue === "safety" ? "Nobody named" : "Website visitor")}</b><span className="text-[12.5px] whitespace-nowrap text-faint">{ago(r.received)}</span></span><span className="line-clamp-2 text-[13.5px] text-soft">{r.title}</span>{(r.assignee || view !== "waiting") && <span className="mt-1 block text-[12.5px] text-faint">{STATUS[r.status][0]}{r.assignee && `, ${r.assignee.name}`}</span>}</span>
              </button></li>;
            })}</ul>
            <Pager page={data.page} count={data.count} per={data.per_page} onPage={(p) => { setPage(p); open(); }} />
          </section>
          {id ? <div className={`contents ${asked ? "" : "max-lg:hidden"}`}><CaseView key={id} queue={queue} id={id} phone={!!asked} back={() => open()} changed={() => { reload(); refresh(); }} closed={() => closed(id)}
            move={(by) => { const next = rows[rows.findIndex((r) => String(r.id) === id) + by]; if (next) open(next.id); }} /></div> : null}
        </div>
      )}
      {answers && <Answers close={() => setAnswers(false)} />}
    </>
  );
}

function CaseView({ queue, id, phone, back, changed, closed: next, move }: { queue: "safety" | "support"; id: string; phone: boolean; back: () => void; changed: () => void; closed: () => void; move: (by: number) => void }) {
  const { can, member, toast } = useSession();
  const path = `inbox/${queue}/${id}`;
  const { data: c, error, reload } = useData<Case>(path);
  const templates = useData<Template[]>(can(`${queue}.act`) ? "replies" : null).data;
  const [note, setNote] = useState("");
  const [answer, setAnswer] = useState("");
  const [writing, setWriting] = useState<"reply" | "note">(queue === "support" ? "reply" : "note");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"suspend" | "none" | "resolved" | null>(null);
  const act = can(`${queue}.act`);
  const done = c?.status === "resolved" || c?.status === "dismissed";
  const suspend = queue === "safety" && act && can("users.suspend") && !!c?.about && !!c.about_active && !done;
  async function save(job: () => Promise<unknown>, text: string) {
    setBusy(true);
    setProblem("");
    try { await job(); toast(text); reload(); changed(); return true; } catch (e) { setProblem((e as Error).message); return false; } finally { setBusy(false); }
  }
  const take = () => void save(() => patch(path, { assignee: member?.id }), "You are handling this one");

  const keys = useRef<(key: string) => boolean>(() => false);
  useEffect(() => {
    keys.current = (key) => {
      if (key === "j") move(1);
      else if (key === "k") move(-1);
      else if (!act || !c || done || busy) return false;
      else if (key === "s" && suspend) setAsking("suspend");
      else if (key === "n") setAsking("none");
      else if (key === "a") take();
      else return false;
      return true;
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || at.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;
      if (keys.current(e.key.toLowerCase())) e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  if (error) return <Problem retry={reload}>{error}</Problem>;
  if (!c) return <Card><Loading /></Card>;
  const x = c.context;
  return (
    <>
      <section aria-label="Case" className="min-w-0 space-y-5">
        {phone && <button type="button" onClick={back} className="inline-flex items-center gap-1.5 font-semibold text-soft lg:hidden"><ArrowLeft size={16} aria-hidden /> All cases</button>}
        <Card>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-xl font-bold break-words">{c.title}</h2><p className="text-soft">{c.source}{c.from ? <>, from <Link className="font-semibold hover:underline" href={`/users/${c.from.id}`}>{c.from.username}</Link></> : ""}, {when(c.received)}</p></div><Badge tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge></div>
          <p className="rounded-[14px] bg-sunken px-5 py-4 text-base break-words whitespace-pre-wrap">{withoutTitle(c.body, c.title) || "They gave no extra text."}</p>
          {c.sender && <p className="mt-3 text-[13.5px] break-all text-soft">{c.sender}</p>}
          {x?.call && <p className="mt-3 flex items-center gap-2 text-soft"><Phone size={16} aria-hidden />This call lasted {duration(x.call.seconds)}{x.call.reason && ` and ended with "${x.call.reason.toLowerCase()}"`}.</p>}
          {x?.similar && <div className="mt-4"><Hint icon={Scale}>The team closed {x.similar.cases} cases like this before and suspended someone in {x.similar.suspended} of them.</Hint></div>}
          {act && !done && <div className="mt-5 flex flex-wrap gap-2.5">
            {suspend && <Button look="main" disabled={busy} onClick={() => setAsking("suspend")}>Suspend and close <Key>S</Key></Button>}
            {queue === "support" && <Button look="main" disabled={busy} onClick={() => setAsking("resolved")}>Close as solved</Button>}
            {queue === "safety" && !suspend && <Button look="main" disabled={busy} onClick={() => setAsking("resolved")}>Close as handled</Button>}
            <Button disabled={busy} onClick={() => setAsking("none")}>Close, no action <Key>N</Key></Button>
            {c.assignee?.id !== member?.id && <Button disabled={busy} onClick={take}>I will handle it <Key>A</Key></Button>}
          </div>}
          {act && done && <Button className="mt-5" busy={busy} onClick={() => void save(() => patch(path, { status: "open" }), "Opened again")}>Open again</Button>}
          {problem && <div className="mt-4"><Problem>{problem}</Problem></div>}
        </Card>
        <Card title="Answers and notes">
          <ul className="space-y-3">{[...c.replies.map((r) => ({ ...r, sent: true })), ...c.notes.map((n) => ({ ...n, sent: false }))].sort((a, b) => a.at.localeCompare(b.at)).map((n) => (
            <li key={`${n.sent}${n.id}`} className={`rounded-[14px] px-4 py-3 ${n.sent ? "ml-6 bg-brand-soft" : "bg-warn-soft"}`}><p className="break-words whitespace-pre-wrap">{n.body}</p><p className="mt-1 text-[13px] text-soft">{n.sent ? "Emailed by" : "Team note by"} {n.author}, {when(n.at)}</p></li>
          ))}</ul>
          {!c.replies.length && !c.notes.length && <p className="text-soft">Nothing yet.</p>}
          {act && (
            <div className="mt-5 space-y-3 border-t border-line pt-5">
              {c.can_reply && <Tabs value={writing} onChange={setWriting} items={[{ value: "reply", label: "Email an answer" }, { value: "note", label: "Team note" }]} />}
              {writing === "reply" && c.can_reply ? <>
                {templates && templates.length > 0 && <Select aria-label="Ready-made answer" value="" onChange={(e) => { const t = templates.find((x) => String(x.id) === e.target.value); if (t) setAnswer(answer.trim() ? `${answer.trimEnd()}\n\n${t.body}` : t.body); }}><option value="">Use a ready-made answer</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>}
                <Area aria-label="Your answer" rows={6} maxLength={5000} placeholder={queue === "safety" ? `Goes to ${c.from?.username ?? "the person who wrote"}, not to the person they reported` : "Your answer goes to their email"} value={answer} onChange={(e) => setAnswer(e.target.value)} />
                <div className="flex flex-wrap gap-2.5"><Button look="main" busy={busy} disabled={!answer.trim()} onClick={async () => { if (await save(() => post(`${path}/reply`, { body: answer, close: false }), "Answer sent")) setAnswer(""); }}>Send</Button>
                  {!done && <Button busy={busy} disabled={!answer.trim()} onClick={async () => { if (await save(() => post(`${path}/reply`, { body: answer, close: true }), "Answer sent and closed")) next(); }}>Send and close</Button>}</div>
              </> : <>
                <Area aria-label="Team note" rows={3} maxLength={2000} placeholder="Only the team sees this" value={note} onChange={(e) => setNote(e.target.value)} />
                <Button busy={busy} disabled={!note.trim()} onClick={async () => { if (await save(() => post(path, { body: note }), "Note added")) setNote(""); }}>Add note</Button>
              </>}
            </div>
          )}
        </Card>
      </section>
      <aside aria-label="About this person" className="min-w-0 space-y-5 lg:col-start-2 min-[1380px]:col-start-auto">
        {x && <Card>
          <Link href={`/users/${x.id}`} className="flex items-center gap-3.5 hover:underline"><Avatar name={x.username} photo={x.photo} size={52} /><span className="min-w-0"><b className="block truncate text-base">{x.username}</b><span className="block text-[13.5px] text-soft">{[x.university, x.country].filter(Boolean).join(", ") || x.display_name}</span></span></Link>
          <div className="mt-3 flex flex-wrap gap-1.5">{!x.is_active && <Badge tone="bad">Suspended</Badge>}<Tags tags={x.tags ?? []} /></div>
          <ul className="mt-4 space-y-2.5 text-[13.5px]">
            <li className="flex gap-2.5"><Clock size={16} className="mt-0.5 text-faint" aria-hidden />Joined {ago(x.joined).toLowerCase()}</li>
            <li className="flex gap-2.5"><Phone size={16} className="mt-0.5 text-faint" aria-hidden />{count(x.calls, "call")}</li>
            {x.dropped > 0 && <li className="flex gap-2.5"><PhoneOff size={16} className="mt-0.5 text-faint" aria-hidden />{count(x.dropped, "call")} dropped</li>}
            {x.blocked_by > 0 && <li className="flex gap-2.5"><ShieldBan size={16} className="mt-0.5 text-faint" aria-hidden />Blocked by {count(x.blocked_by, "student")}</li>}
            {x.suspensions > 0 && <li className="flex gap-2.5"><ShieldBan size={16} className="mt-0.5 text-faint" aria-hidden />Suspended {x.suspensions === 1 ? "once" : `${x.suspensions} times`}</li>}
          </ul>
        </Card>}
        {x && x.earlier.length > 0 && <Card title="Other reports about them" flush><ul>{x.earlier.map((e) => <li key={e.id} className="border-t border-line"><Link href={`/safety?case=${e.id}`} className="block px-6 py-3 hover:bg-sunken/60"><b>{e.title}</b><span className="block text-[13px] text-soft">{e.status}, {ago(e.at).toLowerCase()}</span></Link></li>)}</ul></Card>}
        {act && <Card><Field label="Handled by">{(f) => <Select id={f} disabled={busy} value={c.assignee?.id ?? ""} onChange={(e) => void save(() => patch(path, { assignee: Number(e.target.value) || null }), "Saved")}><option value="">Nobody yet</option>{c.team.map((t) => <option key={t.id} value={t.id}>{t.name}{t.id === member?.id && " (you)"}</option>)}</Select>}</Field></Card>}
        {act && !done && <p className="hidden px-2 text-[13px] text-faint lg:block">Use J and K to move between cases. The next one opens when you close this one.</p>}
      </aside>
      {asking === "suspend" && <SuspendDialog name={c.about!.username} close={() => setAsking(null)} run={async (text, days) => { await patch(path, { suspend_days: days, note: text }); toast("Suspended and closed"); next(); }} />}
      {(asking === "none" || asking === "resolved") && <ActionDialog title={asking === "none" ? "Close without action?" : "Close this case?"} button="Close" reasonLabel="Closing note for the team" explain="It moves to Closed. You can open it again." onClose={() => setAsking(null)} run={async (text) => { await patch(path, { status: asking === "none" ? "dismissed" : "resolved", note: text }); toast("Closed"); next(); }} />}
    </>
  );
}

function Answers({ close }: { close: () => void }) {
  const { data, error, reload } = useData<Template[]>("replies");
  const [open, setOpen] = useState<Template | "new" | null>(null);
  return (
    <Dialog side title="Ready-made answers" onClose={close}>
      {error ? <Problem retry={reload}>{error}</Problem> : !data ? <Loading /> : open ? <AnswerForm row={open === "new" ? null : open} done={() => { setOpen(null); reload(); }} /> : (
        <div className="space-y-4"><p className="text-soft">Write common answers once, then pick them when you reply. You can still change the text before sending.</p>
          <ul className="space-y-2">{data.map((t) => <li key={t.id}><button type="button" onClick={() => setOpen(t)} className="w-full rounded-[14px] border border-line px-4 py-3 text-left hover:border-brand/50"><b>{t.title}</b><span className="line-clamp-2 text-[13.5px] text-soft">{t.body}</span></button></li>)}</ul>
          <Button look="main" onClick={() => setOpen("new")}>New answer</Button></div>
      )}
    </Dialog>
  );
}

function AnswerForm({ row, done }: { row: Template | null; done: () => void }) {
  const { toast } = useSession();
  const [title, setTitle] = useState(row?.title ?? "");
  const [body, setBody] = useState(row?.body ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(job: () => Promise<unknown>, text: string) { setBusy(true); try { await job(); toast(text); done(); } catch (e) { setError((e as Error).message); setBusy(false); } }
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => row ? patch(`replies/${row.id}`, { title, body }) : post("replies", { title, body }), "Saved"); }}>
      <Field label="Name for the team">{(f) => <Input id={f} required autoFocus maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Answer">{(f) => <Area id={f} required rows={10} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
      {error && <Problem>{error}</Problem>}
      <div className="flex justify-between gap-2">{row ? <Button look="quiet" disabled={busy} onClick={() => void run(() => remove(`replies/${row.id}`), "Deleted")}><Trash2 size={16} aria-hidden /> Delete</Button> : <span />}<span className="flex gap-2"><Button onClick={done}>Cancel</Button><Button type="submit" look="main" busy={busy}>Save</Button></span></div>
    </form>
  );
}
