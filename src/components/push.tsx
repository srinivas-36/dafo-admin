"use client";

import { useState } from "react";
import { StudentFilters, type Filters } from "@/components/people";
import { useSession } from "@/components/providers";
import { Picker, type Choice } from "@/components/relation";
import { Area, Badge, Button, Card, Dialog, Empty, Field, Input, Pager, Problem, Select, Table, type Tone } from "@/components/ui";
import { post, remove, type Page } from "@/lib/api";
import { number, when } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Row = { id: number; title: string; message: string; status: string; audience: string; people: number; delivered: number; failed: number; error: string; by: string; scheduled: string | null; completed: string | null };
const STATUS: Record<string, [string, Tone]> = { scheduled: ["Waiting to send", "warn"], processing: ["Sending", "brand"], completed: ["Sent", "good"], failed: ["Failed", "bad"], cancelled: ["Cancelled", "plain"] };
const AUDIENCE: Record<string, string> = { selected: "Chosen students", country: "One country", university: "One university", all: "Everyone", filter: "Filtered students" };

export function PushMessages({ writing, setWriting }: { writing: boolean; setWriting: (on: boolean) => void }) {
  const { can, toast } = useSession();
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useData<Page<Row>>(`push?page=${page}`, 10_000);
  async function cancel(id: number) {
    try { await remove(`push/${id}`); toast("Cancelled"); } catch (e) { toast((e as Error).message); }
    reload();
  }
  return (
    <>
      <Card flush>
        <Table rows={data?.results} error={error} loading={loading} retry={reload} empty={<Empty title="No messages sent yet">Messages you send appear here with their results.</Empty>}
          columns={[
            { head: "Message", cell: (r) => <div className="max-w-sm"><p className="font-semibold">{r.title}</p><p className="text-[13px] text-soft">{r.message}</p></div> },
            { head: "To", cell: (r) => <>{AUDIENCE[r.audience] ?? r.audience}<p className="text-[13px] text-soft">{number(r.people)} {r.people === 1 ? "student" : "students"}</p></> },
            { head: "Result", cell: (r) => r.error ? <span className="text-bad">{r.error}</span> : r.completed ? <span>{number(r.delivered)} delivered, {number(r.failed)} failed</span> : <span className="text-soft">For {when(r.scheduled)}</span> },
            { head: "By", cell: (r) => <span className="text-soft">{r.by}</span> },
            { head: "Status", cell: (r) => <div className="flex items-center gap-2"><Badge tone={STATUS[r.status]?.[1]}>{STATUS[r.status]?.[0] ?? r.status}</Badge>{r.status === "scheduled" && can("push.send") && <Button look="quiet" onClick={() => void cancel(r.id)}>Cancel</Button>}</div> },
          ]} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      <p className="mt-4 text-[13px] text-faint">Messages the app sends by itself, such as call alerts, are under Lists.</p>
      {writing && can("push.send") && <Compose close={() => setWriting(false)} sent={reload} />}
    </>
  );
}

function Compose({ close, sent }: { close: () => void; sent: () => void }) {
  const { can, toast } = useSession();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("selected");
  const [picked, setPicked] = useState<Choice[]>([]);
  const [filters, setFilters] = useState<Filters>({});
  const [later, setLater] = useState("");
  const [count, setCount] = useState<{ people: number; reachable: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const body = { audience, filters: audience === "filter" ? filters : undefined, title, message, scheduled_at: later ? new Date(later).toISOString() : undefined, user_ids: audience === "selected" ? picked.map((p) => p.id) : undefined, ...(audience === "country" || audience === "university" ? { [audience]: picked[0]?.id } : {}) };
  async function go(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!count) setCount(await post("push", { ...body, preview: true }));
      else { await post("push", { ...body, confirm_people: count.people }); toast(later ? "Scheduled" : "Sending now"); sent(); close(); }
    } catch (e) { setError((e as Error).message); setCount(null); }
    setBusy(false);
  }
  return (
    <Dialog side title="New message" onClose={close}>
      <form onSubmit={go} className="space-y-5">
        <fieldset disabled={!!count} className="space-y-5">
          <Field label="Who gets it">{(id) => <Select id={id} value={audience} onChange={(e) => { setAudience(e.target.value); setPicked([]); }}><option value="selected">Chosen students</option>{can("push.broadcast") && <><option value="filter">Students who match filters</option><option value="university">One university</option><option value="country">One country</option><option value="all">Everyone</option></>}</Select>}</Field>
          {audience === "filter" && <div className="rounded-[14px] border border-line p-4 [&>div]:!grid-cols-1 sm:[&>div]:!grid-cols-2"><StudentFilters value={filters} onChange={setFilters} /></div>}
          {audience !== "all" && audience !== "filter" && <Field label={audience === "selected" ? "Students" : audience === "country" ? "Country" : "University"}>{(id) => <Picker key={audience} id={id} many={audience === "selected"} source={audience === "selected" ? "users" : audience === "country" ? "lookup/countries" : "lookup/universities"} value={picked} onChange={setPicked} />}</Field>}
          <Field label="Title" help={`${title.length} of 65`}>{(id) => <Input id={id} required maxLength={65} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
          <Field label="Message" help={`${message.length} of 240`}>{(id) => <Area id={id} required rows={3} maxLength={240} value={message} onChange={(e) => setMessage(e.target.value)} />}</Field>
          <Field label="Send later (optional)" help="In your own time zone. Leave empty to send now.">{(id) => <Input id={id} type="datetime-local" value={later} onChange={(e) => setLater(e.target.value)} />}</Field>
        </fieldset>
        <div><p className="mb-1 text-[13px] font-semibold">Preview</p><div className="rounded-2xl bg-sunken p-4"><p className="text-xs text-faint">DafoTalk</p><p className="font-bold">{title || "Title"}</p><p className="break-words">{message || "Message"}</p></div></div>
        {count && <div className="rounded-xl bg-brand-soft p-4 text-brand-ink"><p className="font-bold">This goes to {number(count.people)} {count.people === 1 ? "student" : "students"}.</p><p>{number(count.reachable)} of them {count.reachable === 1 ? "has" : "have"} push turned on. A sent message cannot be taken back.</p></div>}
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-2">{count ? <Button onClick={() => setCount(null)}>Change</Button> : <Button onClick={close}>Cancel</Button>}<Button type="submit" look="main" busy={busy} disabled={(audience === "filter" ? !Object.keys(filters).length : audience !== "all" && !picked.length) || count?.people === 0}>{count ? (later ? "Schedule" : "Send now") : "Check who gets it"}</Button></div>
      </form>
    </Dialog>
  );
}
