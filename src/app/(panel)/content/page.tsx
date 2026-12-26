/* eslint-disable @next/next/no-img-element */
"use client";

import { BookOpenText, Briefcase, CalendarDays, FileText, Megaphone, MessageCircleQuestion, Mic, Plus, type LucideIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { MediaLibrary } from "@/components/media";
import { useSession } from "@/components/providers";
import { SiteText } from "@/components/site-text";
import { Badge, Button, Card, Dialog, Empty, Field, IconBox, Input, PageHead, Pager, Problem, SearchBox, Select, Table, Tabs } from "@/components/ui";
import { post, query, type Page } from "@/lib/api";
import { ago, when } from "@/lib/format";
import { KINDS, STATES, TEMPLATES, type Kind, type PageRow } from "@/lib/pages";
import { useData, useDebounced } from "@/lib/use-data";

const TABS = [{ value: "page", label: "Pages" }, { value: "post", label: "Blog" }, { value: "episode", label: "Episodes" }, { value: "job", label: "Jobs" }, { value: "media", label: "Pictures" }, { value: "text", label: "Legal and lists" }] as const;
type Tab = (typeof TABS)[number]["value"];
const ICONS: Record<string, LucideIcon> = { blank: FileText, faq: MessageCircleQuestion, announcement: Megaphone, event: CalendarDays, post: BookOpenText, episode: Mic, job: Briefcase };

function Studio() {
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useSession();
  const making = params.get("new");
  const tab = (TABS.find((t) => t.value === (making ?? params.get("tab")))?.value ?? "page") as Tab;
  const kind = tab in KINDS ? (tab as Kind) : null;
  const go = (next: Tab, add = false) => router.replace(`/content?${add ? "new" : "tab"}=${next}`, { scroll: false });
  return (
    <>
      <PageHead title="Content" note="Everything visitors read on the website. Write, check, then publish.">{kind && can("content.edit") && <Button look="main" onClick={() => go(kind, true)}><Plus size={17} aria-hidden /> New {KINDS[kind].one}</Button>}</PageHead>
      <div className="mb-5"><Tabs value={tab} onChange={(t) => go(t)} items={TABS.map((t) => ({ ...t }))} /></div>
      {kind ? <List key={kind} kind={kind} /> : tab === "media" ? <Card><MediaLibrary /></Card> : <SiteText />}
      {making && kind && can("content.edit") && <Create kind={kind} close={() => go(kind)} />}
    </>
  );
}

function List({ kind }: { kind: Kind }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const late = useDebounced(search.trim());
  const { data, error, loading, reload } = useData<Page<PageRow>>(`pages${query({ kind, search: late, status, page })}`);
  return (
    <Card flush>
      <div className="flex flex-wrap items-center gap-3 p-4"><SearchBox placeholder="Search titles" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        <Select aria-label="Status" className="!w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Every status</option><option value="live">Live</option><option value="scheduled">Scheduled</option><option value="draft">Not published</option></Select></div>
      <Table rows={data?.results} error={error} loading={loading} retry={reload} onOpen={(p) => router.push(`/content/${p.id}`)} empty={<Empty title={late || status ? "Nothing found" : `No ${KINDS[kind].many} yet`}>{!late && !status && KINDS[kind].empty}</Empty>}
        columns={[
          { head: "Title", cell: (p) => <div className="flex min-w-52 items-center gap-3.5">{p.cover ? <img src={p.cover} alt="" className="h-11 w-16 shrink-0 rounded-[10px] object-cover" /> : <span className="grid h-11 w-16 shrink-0 place-items-center rounded-[10px] bg-sunken text-faint"><FileText size={19} aria-hidden /></span>}<div className="min-w-0"><p className="line-clamp-1 font-bold">{p.title}</p><p className="truncate text-[13px] text-soft">{KINDS[p.kind].path}/{p.slug}</p></div></div> },
          { head: "Status", cell: (p) => <><Badge tone={STATES[p.status][1]}>{STATES[p.status][0]}</Badge>{p.publish_at && <p className="mt-1 text-[13px] text-soft">{when(p.publish_at)}</p>}</> },
          { head: "Written by", cell: (p) => p.by }, { head: "Changed", cell: (p) => <span className="whitespace-nowrap text-soft">{ago(p.updated)}</span> },
        ]} />
      {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
    </Card>
  );
}

function Create({ kind, close }: { kind: Kind; close: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [start, setStart] = useState(TEMPLATES[kind][0].key);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { const made = await post<PageRow>("pages", { kind, draft: { title, html: TEMPLATES[kind].find((t) => t.key === start)!.html } }); router.push(`/content/${made.id}`); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <Dialog title={`New ${KINDS[kind].one}`} onClose={close}>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Title">{(id) => <Input id={id} autoFocus required maxLength={140} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        {TEMPLATES[kind].length > 1 && <fieldset><legend className="mb-2 text-[13px] font-semibold">Start from</legend><div className="grid gap-2">{TEMPLATES[kind].map((t) => <label key={t.key} className={`flex cursor-pointer items-center gap-3.5 rounded-[14px] border p-3 has-focus-visible:outline-2 has-focus-visible:outline-brand ${start === t.key ? "border-brand bg-brand-soft" : "border-line"}`}><input type="radio" name="start" className="sr-only" checked={start === t.key} onChange={() => setStart(t.key)} /><IconBox icon={ICONS[t.key] ?? FileText} size={38} /><span><b className="block">{t.label}</b><span className="text-[13px] text-soft">{t.note}</span></span></label>)}</div></fieldset>}
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button type="submit" look="main" busy={busy} disabled={!title.trim()}>Start writing</Button></div>
      </form>
    </Dialog>
  );
}

export default function ContentPage() {
  return <Suspense><Studio /></Suspense>;
}
