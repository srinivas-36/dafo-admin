"use client";

import { ArrowLeft, Copy, Eye, Mail, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HtmlEditor } from "@/components/editor";
import { StudentFilters } from "@/components/people";
import { useSession } from "@/components/providers";
import { ActionDialog, Badge, Button, Card, Dialog, Empty, Field, Hint, Input, Loading, Pager, Problem, Select, Table, Tabs, useTitle } from "@/components/ui";
import { patch, post, remove, type Page } from "@/lib/api";
import { CAMPAIGN, whoGets, type Audience, type Campaign } from "@/lib/campaigns";
import { count, number, when } from "@/lib/format";
import { useData } from "@/lib/use-data";

export default function EmailPage() {
  const { id } = useParams<{ id: string }>();
  const [every, setEvery] = useState<number | undefined>();
  const { data, error, reload } = useData<Campaign>(`campaigns/${id}`, every);
  useTitle(data?.subject ?? "Email");
  const moving = data?.status === "sending" || data?.status === "scheduled";
  if (moving !== !!every && data) setEvery(moving ? 5000 : undefined);
  if (error && !data) return <Problem retry={reload}>{error}</Problem>;
  if (!data) return <Card><Loading /></Card>;
  return data.status === "draft" ? <Writer key={data.id} first={data} changed={reload} /> : <Result email={data} changed={reload} />;
}

const back = <Link href="/messages?tab=email" className="inline-flex items-center gap-1.5 font-semibold text-soft hover:text-ink"><ArrowLeft size={16} aria-hidden /> Email</Link>;

function Writer({ first, changed }: { first: Campaign; changed: () => void }) {
  const router = useRouter();
  const { can, toast, member } = useSession();
  const start = { subject: first.subject, preheader: first.preheader, html: first.html, audience: first.audience };
  const [form, setForm] = useState(start);
  const [saved, setSaved] = useState(JSON.stringify(start));
  const [people, setPeople] = useState<number | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [doing, setDoing] = useState<"send" | "delete" | null>(null);
  const [at, setAt] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const edit = can("email.edit");
  const dirty = JSON.stringify(form) !== saved;
  const audience = JSON.stringify(form.audience);
  const path = `campaigns/${first.id}`;

  useEffect(() => {
    let on = true;
    if (!edit) return;
    const timer = setTimeout(() => post<{ people: number }>(`${path}/count`, { audience: JSON.parse(audience) }).then((r) => on && setPeople(r.people), () => on && setPeople(null)), 300);
    return () => { on = false; clearTimeout(timer); };
  }, [audience, path, edit]);
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [dirty]);

  async function run(job: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setError("");
    try {
      if (dirty && edit) { const sent = JSON.stringify(form); await patch(path, form); setSaved(sent); }
      await job();
      if (done) toast(done);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">{back}<Badge>Draft</Badge><span className="text-[13px] text-faint" aria-live="polite">{dirty ? "Not saved yet" : "All changes saved"}</span>
        <span className="ml-auto flex flex-wrap gap-2.5">
          <Button disabled={busy} onClick={() => void run(async () => setPreview((await post<{ html: string }>(`${path}/preview`)).html))}><Eye size={17} aria-hidden /> Preview</Button>
          {edit && <><Button disabled={busy || !form.html} onClick={() => void run(async () => { const r = await post<{ to: string; ready: boolean }>(`${path}/test`); toast(r.ready ? `Test sent to ${r.to}` : "Test made, but this server does not deliver email yet"); })}>Send me a test</Button><Button busy={busy} disabled={!dirty} onClick={() => void run(async () => undefined, "Saved")}>Save draft</Button></>}
          {can("email.send") && edit && <Button look="main" disabled={busy || !form.html || !people} onClick={() => void run(async () => setDoing("send"))}><Send size={16} aria-hidden /> Send</Button>}
        </span></div>
      {!first.ready && <div className="mb-5"><Hint icon={Mail} tone="warn">Email is not set up on this server, so nothing is really delivered.</Hint></div>}
      {error && <div className="mb-5"><Problem>{error}</Problem></div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <Card><div className="space-y-4">
            <Field label="Subject" help={`${form.subject.length} of 150. Around 50 fits on a phone.`}>{(f) => <Input id={f} disabled={!edit} maxLength={150} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />}</Field>
            <Field label="Second line (optional)" help="Shown after the subject in the inbox.">{(f) => <Input id={f} disabled={!edit} maxLength={200} value={form.preheader} onChange={(e) => setForm({ ...form, preheader: e.target.value })} />}</Field>
          </div></Card>
          <HtmlEditor email value={form.html} disabled={!edit} onChange={(html) => setForm((old) => ({ ...old, html }))} />
          <p className="text-[13px] text-faint">{"{{name}}"} becomes the person&apos;s name. The logo text and an unsubscribe link are added for you.</p>
        </div>
        <div className="space-y-5">
          <Card title="Who gets it"><fieldset disabled={!edit} className="space-y-4">
            <Select aria-label="Who gets it" value={form.audience.kind} onChange={(e) => setForm({ ...form, audience: { kind: e.target.value as Audience["kind"], ...(e.target.value === "students" ? { filters: {} } : {}) } })}><option value="students">Students</option><option value="waitlist">The waitlist</option><option value="interest">The interest list</option></Select>
            {form.audience.kind === "students" && <div className="[&>div]:!grid-cols-1 sm:[&>div]:!grid-cols-2"><StudentFilters value={form.audience.filters ?? {}} onChange={(filters) => setForm({ ...form, audience: { kind: "students", filters } })} /></div>}
            {people !== null && <p className="rounded-[14px] bg-brand-soft px-4 py-3 font-semibold text-brand-ink">{count(people, "person", "people")} will get this. Suspended and unsubscribed people are left out.</p>}
          </fieldset></Card>
          {edit && <Button look="quiet" onClick={() => setDoing("delete")}><Trash2 size={16} aria-hidden /> Delete this draft</Button>}
        </div>
      </div>
      {preview !== null && <PreviewDialog html={preview} subject={form.subject} close={() => setPreview(null)} />}
      {doing === "send" && <ActionDialog reason={false} title={`Send to ${count(people ?? 0, "person", "people")}?`} button={at ? "Schedule" : "Send now"} explain={`"${form.subject}" goes to ${whoGets(form.audience).toLowerCase()}. A sent email cannot be taken back, so send yourself a test first.`} onClose={() => setDoing(null)}
        extra={<Field label="Send later (optional)" help="In your own time zone. Leave empty to send now.">{(f) => <Input id={f} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />}</Field>}
        run={async () => { await post(`${path}/send`, { confirm_people: people, at: at ? new Date(at).toISOString() : undefined }); toast(at ? "Scheduled" : "Sending now"); changed(); }} />}
      {doing === "delete" && <ActionDialog danger reason={false} title="Delete this draft?" button="Delete" explain={`From ${member?.name}'s view and everyone else's. This cannot be undone.`} onClose={() => setDoing(null)} run={async () => { await remove(path); setSaved(JSON.stringify(form)); toast("Deleted"); router.replace("/messages?tab=email"); }} />}
    </>
  );
}

type Delivery = { id: number; email: string; status: string; status_label: string; error: string; at: string | null };
function Result({ email: c, changed }: { email: Campaign; changed: () => void }) {
  const router = useRouter();
  const { can, toast } = useSession();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [stopping, setStopping] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const { data, error, loading, reload } = useData<Page<Delivery>>(`campaigns/${c.id}/deliveries?page=${page}${status && `&status=${status}`}`, c.status === "sending" ? 5000 : undefined);
  const total = Object.values(c.counts).reduce((a, b) => a + b, 0);
  const quick = async (job: () => Promise<unknown>) => { try { await job(); } catch (e) { toast((e as Error).message); } };
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">{back}<Badge tone={CAMPAIGN[c.status][1]}>{CAMPAIGN[c.status][0]}</Badge><span className="ml-auto flex flex-wrap gap-2.5">
        <Button onClick={() => void quick(async () => setPreview((await post<{ html: string }>(`campaigns/${c.id}/preview`)).html))}><Eye size={17} aria-hidden /> See the email</Button>
        {can("email.edit") && <Button onClick={() => void quick(async () => router.push(`/messages/${(await post<Campaign>(`campaigns/${c.id}/copy`)).id}`))}><Copy size={16} aria-hidden /> Copy as new</Button>}
        {can("email.send") && (c.status === "scheduled" || c.status === "sending") && <Button look="danger" onClick={() => setStopping(true)}>Stop sending</Button>}</span></div>
      <h1 className="text-[27px] leading-tight font-extrabold break-words sm:text-[32px]">{c.subject}</h1>
      <p className="mt-1 mb-6 text-soft">{whoGets(c.audience)}. {c.status === "scheduled" ? `Goes out ${when(c.scheduled_at)}` : `Started ${when(c.started_at)}`}, by {c.by}</p>
      {c.error && <div className="mb-5"><Problem>{c.error}</Problem></div>}
      <dl className="mb-5 grid grid-cols-2 gap-5 rounded-[18px] border border-line bg-card p-6 sm:grid-cols-4">{[["People", total], ["Accepted for delivery", c.counts.sent], ["Still waiting", c.counts.waiting + c.counts.sending], ["Failed", c.counts.failed]].map(([l, n]) => <div key={l}><dt className="text-soft">{l}</dt><dd className="text-[30px] leading-tight font-extrabold tracking-tight tabular-nums">{number(n as number)}</dd></div>)}</dl>
      <Card title="Person by person" flush action={<Tabs value={status} onChange={(s) => { setStatus(s); setPage(1); }} items={[{ value: "", label: "All" }, { value: "sent", label: "Sent" }, { value: "failed", label: "Failed" }]} />}>
        <Table rows={data?.results} error={error} loading={loading && !data} retry={reload} empty={<Empty title={c.status === "scheduled" ? "Not started yet" : "Nobody here"} />} columns={[
          { head: "Email", cell: (d) => d.email }, { head: "Result", cell: (d) => <><Badge tone={d.status === "sent" ? "good" : d.status === "failed" ? "bad" : "plain"}>{d.status_label}</Badge>{d.error && <p className="mt-1 text-[13px] text-bad">{d.error}</p>}</> }, { head: "When", cell: (d) => <span className="text-soft">{when(d.at)}</span> },
        ]} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      {preview !== null && <PreviewDialog html={preview} subject={c.subject} close={() => setPreview(null)} />}
      {stopping && <ActionDialog danger reason={false} title="Stop sending?" button="Stop" explain="People who already got it keep it. Nobody else will get it." onClose={() => setStopping(false)} run={async () => { await post(`campaigns/${c.id}/cancel`); toast("Stopped"); changed(); }} />}
    </>
  );
}

function PreviewDialog({ html, subject, close }: { html: string; subject: string; close: () => void }) {
  const [size, setSize] = useState<"desktop" | "phone">("desktop");
  return <Dialog wide title={subject} onClose={close}><div className="mb-4"><Tabs value={size} onChange={setSize} items={[{ value: "desktop", label: "Computer" }, { value: "phone", label: "Phone" }]} /></div><iframe title="Email preview" sandbox="allow-same-origin" srcDoc={html} className={`mx-auto block h-[62vh] rounded-[18px] border border-line bg-white ${size === "phone" ? "w-[375px] max-w-full" : "w-full"}`} /></Dialog>;
}
