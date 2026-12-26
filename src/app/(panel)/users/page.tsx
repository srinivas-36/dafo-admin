"use client";

import { Bookmark, Columns3, Download, ListFilter, Plus, Tag as TagIcon, Trash2, Upload, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { StudentFilters, StudentForm, StudentImport, SuspendDialog, Tags, type Filters, type Tag } from "@/components/people";
import { useSession } from "@/components/providers";
import { ActionDialog, Avatar, Badge, Button, Card, Empty, Input, PageHead, Pager, Pop, SearchBox, Table, Tabs, Tick, type Column } from "@/components/ui";
import { download, post, query, remove, type Page } from "@/lib/api";
import { ago, count, number, when } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

export type UserRow = { id: number; username: string; display_name: string; email: string; is_active: boolean; joined: string; university: string | null; country: string | null; has_profile: boolean; photo: string | null; deleted: boolean; calls: number; last_active: string | null; tags: Tag[] };
type View = { name: string; params: Filters };
const none = <span className="text-faint">Not set</span>;
const COLUMNS: Column<UserRow>[] = [
  { head: "Student", sort: "username", cell: (u) => <span className="flex min-w-44 items-center gap-3"><Avatar name={u.username} photo={u.photo} size={40} /><span className="min-w-0"><span className="block truncate font-bold">{u.username}</span><span className="block truncate text-[13px] text-soft">{u.display_name || "No name yet"}</span></span></span> },
  { head: "University", sort: "university", cell: (u) => <span className="line-clamp-2 min-w-32">{u.university ?? none}</span> },
  { head: "From", sort: "country", cell: (u) => u.country ?? none },
  { head: "Calls", cell: (u) => <span className="tabular-nums">{number(u.calls)}</span> },
  { head: "Last active", cell: (u) => <span className="whitespace-nowrap text-soft">{ago(u.last_active)}</span> },
  { head: "Joined", sort: "joined", cell: (u) => <span className="whitespace-nowrap text-soft" title={when(u.joined)}>{ago(u.joined)}</span> },
  { head: "Email", hidden: true, cell: (u) => <span className="text-soft">{u.email}</span> },
  { head: "Tags", cell: (u) => <span className="flex flex-wrap gap-1"><Tags tags={u.tags} /></span> },
  { head: "Status", cell: (u) => u.deleted ? <Badge>Details removed</Badge> : !u.is_active ? <Badge tone="bad">Suspended</Badge> : u.has_profile ? <Badge tone="good">Active</Badge> : <Badge tone="warn">No profile</Badge> },
];

function Students() {
  const params = useSearchParams();
  const router = useRouter();
  const { can, toast, prefs, setPref } = useSession();
  const all = Object.fromEntries(params.entries());
  const { sort = "-joined", add, import: importing, ...filters } = all;
  const [search, setSearch] = useState(filters.search ?? "");
  const [page, setPage] = useState(1);
  const [ids, setIds] = useState<number[]>([]);
  const [more, setMore] = useState(false);
  const [doing, setDoing] = useState<"suspend" | "restore" | "sign_out" | "export" | null>(null);
  const [naming, setNaming] = useState("");
  const late = useDebounced(search.trim());
  const extra = Object.entries(filters).filter(([k]) => k !== "search" && k !== "status").length;
  const active: Filters = { ...filters, search: late };
  if (!late) delete active.search;
  const { data, error, loading, reload } = useData<Page<UserRow>>(`users${query({ ...active, sort, page })}`, 30_000);
  const tags = useData<(Tag & { students: number })[]>("tags");
  const views = (prefs["views.students"] as View[] | undefined) ?? [];
  const hidden = (prefs["columns.students"] as string[] | undefined) ?? COLUMNS.filter((c) => c.hidden).map((c) => c.head);
  const show = (next: Record<string, string | undefined>) => { setPage(1); router.replace(`/users${query(next)}`, { scroll: false }); };
  const apply = (f: Filters) => { setIds([]); setSearch(f.search ?? ""); show({ ...f, sort }); };
  const done = (text: string) => { toast(text); setIds([]); reload(); tags.reload(); };
  const bulk = (body: object) => post<{ changed: number; skipped: number }>("users/bulk", { ids, ...body });

  async function tagThem(tag: number, on: boolean) {
    try { const r = await bulk({ action: on ? "tag" : "untag", tag }); done(`${on ? "Tagged" : "Untagged"} ${count(r.changed, "student")}`); } catch (e) { toast((e as Error).message); }
  }
  return (
    <>
      <PageHead title="Students" note={data ? `${count(data.count, "student")}${extra || late || filters.status ? " match" : " in total"}` : "Find anyone, see their activity, and act on their account."}>
        {can("users.export") && <Button disabled={!data?.count} onClick={() => setDoing("export")}><Download size={16} aria-hidden /> Export</Button>}
        {can("users.edit") && <><Button onClick={() => show({ ...all, import: "1" })}><Upload size={16} aria-hidden /> Import</Button><Button look="main" onClick={() => show({ ...all, add: "1" })}><Plus size={17} aria-hidden /> Add student</Button></>}
      </PageHead>
      <Card>
        <div className="-m-2 flex flex-wrap items-center gap-2.5">
          <SearchBox placeholder="Username, name or full email" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
          <Tabs value={filters.status ?? ""} onChange={(status) => apply({ ...active, status })} items={[{ value: "", label: "All" }, { value: "active", label: "Active" }, { value: "suspended", label: "Suspended" }, { value: "incomplete", label: "No profile" }]} />
          <Button aria-expanded={more} onClick={() => setMore(!more)}><ListFilter size={16} aria-hidden /> Filters{extra > 0 && <span className="rounded-full bg-brand px-2 text-xs leading-5 text-white">{extra}</span>}</Button>
          <span className="ml-auto flex gap-2.5">
            <Pop align="right" label={<><Bookmark size={16} aria-hidden /> Views</>}>{(close) => (
              <div className="space-y-1">
                {views.map((v) => <div key={v.name} className="flex items-center"><button type="button" className="flex-1 truncate rounded-lg px-2.5 py-2 text-left font-semibold hover:bg-sunken" onClick={() => { apply(v.params); close(); }}>{v.name}</button><button type="button" aria-label={`Remove ${v.name}`} className="rounded-lg p-2 text-faint hover:text-bad" onClick={() => setPref("views.students", views.filter((x) => x.name !== v.name))}><Trash2 size={15} /></button></div>)}
                {!views.length && <p className="px-2.5 py-2 text-soft">Save the current search and filters to open them again with one click.</p>}
                <form className="flex gap-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); setPref("views.students", [...views.filter((x) => x.name !== naming.trim()), { name: naming.trim(), params: active }]); setNaming(""); toast("View saved"); close(); }}>
                  <Input aria-label="Name for this view" placeholder="Name this view" required maxLength={40} value={naming} onChange={(e) => setNaming(e.target.value)} /><Button type="submit" look="main" disabled={!naming.trim()}>Save</Button>
                </form>
              </div>
            )}</Pop>
            <Pop align="right" label={<><Columns3 size={16} aria-hidden /> Columns</>}>{() => COLUMNS.slice(1).map((c) => <label key={c.head} className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 font-semibold hover:bg-sunken"><Tick label={c.head} on={!hidden.includes(c.head)} onChange={(on) => setPref("columns.students", on ? hidden.filter((h) => h !== c.head) : [...hidden, c.head])} />{c.head}</label>)}</Pop>
          </span>
        </div>
        {more && <div className="mt-7 border-t border-line pt-5"><StudentFilters value={active} onChange={apply} />{extra > 0 && <Button look="quiet" className="mt-3 -ml-2" onClick={() => apply({})}><X size={16} aria-hidden /> Clear filters</Button>}</div>}
      </Card>
      <Card flush className="mt-4 overflow-hidden [&_thead_tr]:border-t-0">
        <Table rows={data?.results} error={error} loading={loading} retry={reload} sort={sort} onSort={(next) => show({ ...active, sort: next })} ticked={can("users.edit") || can("users.suspend") || can("users.export") ? { ids, set: setIds } : undefined}
          onOpen={(u) => router.push(`/users/${u.id}`)} columns={COLUMNS.filter((c) => !hidden.includes(c.head))}
          empty={<Empty title="No students found">Try a different search or filter.</Empty>} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      {ids.length > 0 && (
        <div role="region" aria-label="Chosen students" className="rise sticky bottom-20 z-20 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl bg-ink p-2.5 pl-5 text-bg shadow-2xl lg:bottom-5 [&_button]:text-ink">
          <b className="mr-2">{ids.length} chosen</b>
          {can("users.edit") && <Pop label={<><TagIcon size={16} aria-hidden /> Tag</>}>{(close) => <TagMenu tags={tags.data ?? []} pick={(t, on) => { close(); void tagThem(t, on); }} />}</Pop>}
          {can("users.suspend") && <><Button onClick={() => setDoing("sign_out")}>Sign out</Button><Button onClick={() => setDoing("restore")}>Restore</Button><Button onClick={() => setDoing("suspend")}>Suspend</Button></>}
          {can("users.export") && <Button onClick={() => setDoing("export")}>Export</Button>}
          <button type="button" aria-label="Clear choice" onClick={() => setIds([])} className="rounded-lg p-2 !text-bg opacity-80 hover:opacity-100"><X size={18} /></button>
        </div>
      )}
      {doing === "suspend" && <SuspendDialog name={count(ids.length, "student")} close={() => setDoing(null)} run={async (reason, days) => { const r = await bulk({ action: "suspend", reason, days }); done(`${count(r.changed, "student")} suspended`); }} />}
      {(doing === "restore" || doing === "sign_out") && <ActionDialog title={`${doing === "restore" ? "Restore" : "Sign out"} ${count(ids.length, "student")}?`} button={doing === "restore" ? "Restore" : "Sign out"} reason={doing === "restore"}
        explain={doing === "restore" ? "Suspended students in your choice can sign in and be matched again." : "They need to sign in again on every device."} onClose={() => setDoing(null)}
        run={async (reason) => { const r = await bulk({ action: doing, reason }); done(`Done for ${count(r.changed, "student")}`); }} />}
      {doing === "export" && <ActionDialog title="Download students?" button="Download" explain={<>{ids.length ? `The ${count(ids.length, "student")} you chose.` : `All ${count(data?.count ?? 0, "student")} that match your search and filters.`} {can("users.pii") ? "The file holds emails and real names, so keep it safe and delete it after use." : "Emails and real names are left out, because your role cannot see them."}</>} onClose={() => setDoing(null)}
        run={async (reason) => { await download("users/export", "dafotalk-students.csv", { method: "POST", body: { reason, ...(ids.length ? { ids } : { filters: active }) } }); toast("Downloaded"); }} />}
      {add && <StudentForm close={() => show({ ...all, add: undefined })} saved={(id) => router.push(`/users/${id}`)} />}
      {importing && <StudentImport close={() => show({ ...all, import: undefined })} saved={reload} />}
    </>
  );
}

function TagMenu({ tags, pick }: { tags: (Tag & { students: number })[]; pick: (tag: number, on: boolean) => void }) {
  const { toast } = useSession();
  const [name, setName] = useState("");
  const [gone, setGone] = useState<number[]>([]);
  return (
    <div className="space-y-1 text-ink">
      {tags.filter((t) => !gone.includes(t.id)).map((t) => <div key={t.id} className="flex items-center gap-1"><button type="button" className="flex flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-left font-semibold hover:bg-sunken" onClick={() => pick(t.id, true)}>{t.name}<span className="text-[13px] font-medium text-faint">{t.students}</span></button><Button look="quiet" className="!px-2 text-[13px]" onClick={() => pick(t.id, false)}>Take off</Button>{t.students === 0 && <button type="button" aria-label={`Delete the tag ${t.name}`} className="p-1.5" onClick={async () => { try { await remove(`tags/${t.id}`); setGone([...gone, t.id]); } catch (e) { toast((e as Error).message); } }}><Trash2 size={15} /></button>}</div>)}
      <form className="flex gap-2 border-t border-line pt-3" onSubmit={async (e) => { e.preventDefault(); try { pick((await post<Tag>("tags", { name })).id, true); } catch (x) { toast((x as Error).message); } }}>
        <Input aria-label="New tag" placeholder="New tag" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" look="main" className="!text-white" disabled={!name.trim()}>Add</Button>
      </form>
    </div>
  );
}

export default function UsersPage() {
  return <Suspense><Students /></Suspense>;
}
