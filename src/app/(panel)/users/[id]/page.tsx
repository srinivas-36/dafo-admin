"use client";

import { ArrowLeft, Ban, Camera, Flag, Lightbulb, LogOut, MessageCircle, Pencil, Phone, PhoneOff, RotateCcw, Search, ShieldCheck, StickyNote, Trash2, UserCheck, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { StudentForm, SuspendDialog, Tags, tagTone, type Tag } from "@/components/people";
import { useSession } from "@/components/providers";
import { ActionDialog, Area, Avatar, Badge, Button, Card, Empty, Field, Hint, IconBox, Input, Loading, Pop, Problem, Tabs, Tick, useTitle, type Tone } from "@/components/ui";
import { api, post, remove, type Person } from "@/lib/api";
import { ago, duration, number, when } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Detail = {
  id: number; username: string; display_name: string; email: string; is_active: boolean; joined: string; email_verified: boolean; photo: string | null; anonymised: boolean; has_profile: boolean; tags: Tag[];
  profile: { label: string; value: string | number | null }[]; counts: { searches: number; calls: number; average_seconds: number | null; blocked_by: number; reports: number };
  suspensions: { reason: string; until: string | null; by: string; at: string; lifted: string | null; lifted_by: string }[];
};
type Event = { at: string; group: "account" | "calls" | "support" | "safety" | "admin"; icon: string; title: string; note: string; person?: Person; seconds?: number | null; case?: number };
type Note = { id: number; author: string; body: string; at: string };
type Action = "reveal" | "suspend" | "restore" | "sign_out" | "anonymise" | "email";
const ICONS: Record<string, [LucideIcon, Tone]> = {
  joined: [UserPlus, "good"], profile: [UserCheck, "good"], call: [Phone, "brand"], bad_call: [PhoneOff, "warn"], search: [Search, "plain"], message: [MessageCircle, "brand"], suspended: [Ban, "bad"],
  restored: [RotateCcw, "good"], note: [StickyNote, "warn"], reported: [Flag, "bad"], report: [Flag, "plain"], admin: [ShieldCheck, "plain"],
};
const dayOf = (at: string) => {
  const d = new Date(at), today = new Date(), before = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === before.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const { can, toast } = useSession();
  const { data: u, error, reload } = useData<Detail>(`users/${id}`);
  const story = useData<{ events: Event[]; hint: string }>(`users/${id}/timeline`);
  const [action, setAction] = useState<Action | null>(null);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [secret, setSecret] = useState<{ email: string; real_name: string } | null>(null);
  const [group, setGroup] = useState("");
  const [limit, setLimit] = useState(25);
  useTitle(u?.username ?? "Student");
  const back = <Link href="/users" className="mb-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-soft hover:text-ink"><ArrowLeft size={16} aria-hidden /> Students</Link>;
  if (error) return <>{back}<Problem retry={reload}>{error}</Problem></>;
  if (!u) return <>{back}<Card><Loading /></Card></>;

  const refresh = () => { reload(); story.reload(); };
  const edit = can("users.edit") && !u.anonymised;
  const current = u.suspensions.find((s) => !s.lifted);
  const events = (story.data?.events ?? []).filter((e) => !group || e.group === group);
  const shown = events.slice(0, limit);
  async function run(reason: string, extra: object = {}) {
    const result = await post<{ email?: string; real_name?: string }>(`users/${id}/${action}`, { reason, ...extra });
    if (action === "reveal") setSecret({ email: result.email ?? "", real_name: result.real_name ?? "" });
    else toast("Done");
    if (action === "email") setSecret(null);
    refresh();
  }
  return (
    <>
      {back}
      <header className="mb-6 flex flex-wrap items-center gap-5">
        <Photo user={u} edit={edit && u.has_profile} saved={refresh} />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-[27px] leading-tight font-extrabold break-words sm:text-[32px]">{u.display_name || u.username}</h1>
          <p className="text-soft">{u.username}, joined {when(u.joined)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {u.anonymised ? <Badge>Details removed</Badge> : !u.is_active ? <Badge tone="bad">Suspended</Badge> : u.has_profile ? <Badge tone="good">Active</Badge> : <Badge tone="warn">No profile yet</Badge>}
            {!u.anonymised && !u.email_verified && <Badge tone="warn">Has not signed in with this email</Badge>}
            <Tags tags={u.tags} />
            {edit && <TagPicker id={u.id} tags={u.tags} saved={reload} />}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {edit && <Button onClick={() => setEditing(true)}><Pencil size={16} aria-hidden /> Edit</Button>}
          {can("users.suspend") && !u.anonymised && <Button onClick={() => setAction("sign_out")}><LogOut size={16} aria-hidden /> Sign out</Button>}
          {can("users.suspend") && !u.anonymised && (u.is_active ? <Button look="danger" onClick={() => setAction("suspend")}>Suspend</Button> : <Button look="main" onClick={() => setAction("restore")}>Restore</Button>)}
        </div>
      </header>
      {!u.is_active && current && <div className="mb-5"><Hint icon={Ban} tone="bad">Suspended {current.until ? `until ${when(current.until)}` : "until someone restores them"} by {current.by}. {current.reason}</Hint></div>}
      {story.data?.hint && <div className="mb-5"><Hint icon={Lightbulb}>{story.data.hint}</Hint></div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <dl className="grid grid-cols-2 gap-5 rounded-[18px] border border-line bg-card p-6 sm:grid-cols-5">
            {[["Calls", number(u.counts.calls)], ["Usual call", u.counts.average_seconds ? duration(u.counts.average_seconds) : "None"], ["Searches", number(u.counts.searches)], ["Reports", number(u.counts.reports)], ["Blocked by", number(u.counts.blocked_by)]].map(([k, v]) => <div key={k}><dt className="text-[13.5px] text-soft">{k}</dt><dd className="text-2xl font-extrabold tracking-tight">{v}</dd></div>)}
          </dl>
          <Card title="Everything that happened" flush>
            <div className="px-6 pb-3"><Tabs value={group} onChange={(g) => { setGroup(g); setLimit(25); }} items={[{ value: "", label: "All" }, { value: "calls", label: "Calls" }, { value: "safety", label: "Safety" }, { value: "support", label: "Support" }, { value: "admin", label: "Team" }]} /></div>
            {story.error ? <div className="p-6"><Problem retry={story.reload}>{story.error}</Problem></div> : !story.data ? <div className="p-6"><Loading /></div> : !events.length ? <Empty title="Nothing here yet" /> : (
              <ol className="pb-3">
                {shown.map((e, i) => {
                  const [icon, tone] = ICONS[e.icon] ?? ICONS.admin;
                  const day = dayOf(e.at);
                  return (
                    <li key={`${e.at}${e.icon}${i}`}>
                      {(i === 0 || day !== dayOf(shown[i - 1].at)) && <p className="px-6 pt-4 pb-1 text-[13px] font-semibold text-faint">{day}</p>}
                      <div className="flex items-start gap-3.5 px-6 py-2.5">
                        <IconBox icon={icon} tone={tone} size={38} />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="font-semibold break-words">{e.title}{e.person && <> <Link className="text-brand-ink hover:underline" href={`/users/${e.person.id}`}>{e.person.username}</Link></>}{!!e.seconds && <span className="font-medium text-soft">, {duration(e.seconds)}</span>}</p>
                          {e.note && <p className="text-[13.5px] break-words whitespace-pre-wrap text-soft">{e.note}</p>}
                          {e.case && <Link href={`/safety?case=${e.case}`} className="text-[13.5px] font-semibold text-brand-ink hover:underline">Open the case</Link>}
                        </div>
                        <time className="pt-1 text-[13px] whitespace-nowrap text-faint" dateTime={e.at} title={when(e.at)}>{new Date(e.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</time>
                      </div>
                    </li>
                  );
                })}
                {events.length > limit && <li className="px-6 py-3"><Button onClick={() => setLimit(limit + 50)}>Show older</Button></li>}
              </ol>
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card title="Profile">
            <dl className="space-y-3">
              <div><dt className="text-[13px] text-faint">Email</dt><dd className="font-semibold break-all">{secret?.email ?? u.email}</dd></div>
              {secret && <div><dt className="text-[13px] text-faint">Real name</dt><dd className="font-semibold">{secret.real_name || "Not given"}</dd></div>}
              {u.profile.map((p) => <div key={p.label}><dt className="text-[13px] text-faint">{p.label}</dt><dd className="font-semibold break-words">{p.value || "Not given"}</dd></div>)}
            </dl>
            {!u.anonymised && can("users.pii") && <div className="mt-5 grid gap-2">{!secret && <Button onClick={() => setAction("reveal")}>Show email and real name</Button>}{edit && <Button onClick={() => setAction("email")}>Change email address</Button>}</div>}
          </Card>
          <Notes id={u.id} edit={edit} changed={story.reload} />
          {can("users.anonymise") && !u.anonymised && <Card title="Delete request" note="When a student asks for their data to be removed."><Button look="danger" className="w-full" onClick={() => setAction("anonymise")}>Remove personal details</Button></Card>}
        </div>
      </div>
      {editing && <StudentForm id={u.id} close={() => setEditing(false)} saved={refresh} />}
      {action === "suspend" && <SuspendDialog name={u.username} close={() => setAction(null)} run={(reason, days) => run(reason, { days })} />}
      {action === "reveal" && <ActionDialog title="Show email and real name?" button="Show details" explain="Only do this when you need it. Your name, the time and the reason are saved in the audit log." onClose={() => setAction(null)} run={run} />}
      {action === "restore" && <ActionDialog title={`Restore ${u.username}?`} button="Restore" explain="They can sign in and be matched again straight away." onClose={() => setAction(null)} run={run} />}
      {action === "sign_out" && <ActionDialog title="Sign out everywhere?" button="Sign out" reason={false} explain="They need to sign in again on every device. Their account is not changed." onClose={() => setAction(null)} run={run} />}
      {action === "email" && <ActionDialog title="Change email address?" button="Change email" explain="The sign-in code goes to the new address from now on, and they are signed out everywhere. First make sure the new address is really theirs." onClose={() => setAction(null)} run={(reason) => run(reason, { email })}
        extra={<Field label="New university email">{(f) => <Input id={f} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>} />}
      {action === "anonymise" && <ActionDialog danger title="Remove personal details?" button="Remove for good" typed={u.username} explain="Their name, email, photo, notes and devices are erased for good. Reports and call history stay, without a name. This cannot be undone." onClose={() => setAction(null)} run={(reason) => run(reason, { confirm_text: u.username })} />}
    </>
  );
}

function Photo({ user: u, edit, saved }: { user: Detail; edit: boolean; saved: () => void }) {
  const { toast } = useSession();
  const file = useRef<HTMLInputElement>(null);
  async function send(job: Promise<unknown>, done: string) { try { await job; toast(done); saved(); } catch (e) { toast((e as Error).message); } }
  const face = <Avatar key={u.photo} name={u.username} photo={u.photo} size={84} />;
  if (!edit) return face;
  return (
    <div className="relative">
      {face}
      <div className="absolute -right-2 -bottom-2 [&>div>button]:!min-h-8 [&>div>button]:!rounded-full [&>div>button]:!px-2">
        <Pop label={<><Camera size={16} aria-hidden /><span className="sr-only">Change picture</span></>}>{(close) => <div className="grid gap-1">
          <Button look="quiet" className="!justify-start" onClick={() => file.current?.click()}>Upload a picture</Button>
          {u.photo && <Button look="quiet" className="!justify-start" onClick={() => { close(); void send(post(`users/${u.id}/photo`, { avatar_path: "" }), "Picture removed"); }}>Remove the picture</Button>}
          <p className="px-4 py-1 text-[13px] text-soft">JPG or PNG, up to 5 MB.</p>
          <input ref={file} type="file" aria-label="Picture file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const form = new FormData(); form.set("file", f); close(); void send(api(`users/${u.id}/photo`, { method: "POST", form }), "Picture changed"); }} />
        </div>}</Pop>
      </div>
    </div>
  );
}

function TagPicker({ id, tags, saved }: { id: number; tags: Tag[]; saved: () => void }) {
  const { toast } = useSession();
  const { data, reload } = useData<Tag[]>("tags");
  const [name, setName] = useState("");
  async function set(tag: number, on: boolean) { try { await post("users/bulk", { action: on ? "tag" : "untag", ids: [id], tag }); saved(); } catch (e) { toast((e as Error).message); } }
  return (
    <span className="[&>div>button]:!min-h-7 [&>div>button]:!px-2 [&>div>button]:!text-[12.5px]"><Pop look="quiet" label="Tags">{() => <div className="space-y-1">
      {data?.map((t) => <label key={t.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 hover:bg-sunken"><Tick label={t.name} on={tags.some((x) => x.id === t.id)} onChange={(on) => void set(t.id, on)} /><Badge tone={tagTone(t.tone)}>{t.name}</Badge></label>)}
      <form className="flex gap-2 border-t border-line pt-3" onSubmit={async (e) => { e.preventDefault(); try { const t = await post<Tag>("tags", { name }); setName(""); reload(); await set(t.id, true); } catch (x) { toast((x as Error).message); } }}>
        <Input aria-label="New tag" placeholder="New tag" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" look="main" disabled={!name.trim()}>Add</Button>
      </form>
    </div>}</Pop></span>
  );
}

function Notes({ id, edit, changed }: { id: number; edit: boolean; changed: () => void }) {
  const { toast } = useSession();
  const { data, error, reload } = useData<Note[]>(`users/${id}/notes`);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(job: Promise<unknown>) { setBusy(true); try { await job; setBody(""); reload(); changed(); } catch (e) { toast((e as Error).message); } setBusy(false); }
  return (
    <Card title="Team notes" note="Students never see these.">
      {error ? <Problem retry={reload}>{error}</Problem> : <div className="space-y-4">
        {data?.map((n) => <div key={n.id} className="group flex gap-2 rounded-[14px] bg-warn-soft px-4 py-3"><div className="min-w-0 flex-1"><p className="break-words whitespace-pre-wrap">{n.body}</p><p className="mt-1 text-[13px] text-soft">{n.author}, {ago(n.at).toLowerCase()}</p></div>{edit && <button type="button" aria-label="Delete note" disabled={busy} className="self-start p-1 text-soft hover:text-bad" onClick={() => void run(remove(`users/${id}/notes?note=${n.id}`))}><Trash2 size={15} /></button>}</div>)}
        {data && !data.length && !edit && <p className="text-soft">No notes yet.</p>}
        {edit && <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); void run(post(`users/${id}/notes`, { body })); }}><Area aria-label="New note" rows={3} maxLength={2000} placeholder="Write something the team should know" value={body} onChange={(e) => setBody(e.target.value)} /><Button type="submit" busy={busy} disabled={!body.trim()}>Add note</Button></form>}
      </div>}
    </Card>
  );
}
