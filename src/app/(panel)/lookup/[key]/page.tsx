"use client";

import { ArrowLeft, Download, Plus, Upload, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LookupForm, LookupImport, type Lookup, type LookupField, type LookupRow } from "@/components/lookup-form";
import { useSession } from "@/components/providers";
import { Picker, type Choice } from "@/components/relation";
import { ActionDialog, Badge, Button, Card, Dialog, Empty, Field, Input, Loading, PageHead, Pager, Problem, SearchBox, Select, Table, Toggle } from "@/components/ui";
import { download, patch, post, query, type Page } from "@/lib/api";
import { count, number } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

type Failed = { id: number; label: string; error: string };
type Usage = Record<string, { students: number; other: number }>;

function show(field: LookupField, value: unknown): ReactNode {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length)) return <span className="text-faint">Not set</span>;
  if (field.name === "image_path") return (
    <span className="inline-flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {String(value).startsWith("/media/") && <img src={String(value)} alt="" className="size-9 rounded-lg object-cover" />}{String(value).split("/").pop()}
    </span>
  );
  if (field.type === "bool") return <Badge tone={value ? "good" : "plain"}>{value ? "Yes" : "No"}</Badge>;
  if (field.choices) return field.choices.find((c) => c.value === value)?.label ?? String(value);
  const one = (v: unknown) => typeof v === "object" && v ? String((v as { name: string }).name) : String(v);
  const text = Array.isArray(value) ? value.map(one).join(", ") : one(value);
  return <span className="line-clamp-2 max-w-md">{text}</span>;
}

export default function LookupListPage() {
  const { key } = useParams<{ key: string }>();
  const { can, toast } = useSession();
  const index = useData<Lookup[]>("lookup");
  const list = index.data?.find((l) => l.key === key);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [ids, setIds] = useState<number[]>([]);
  const [editing, setEditing] = useState<LookupRow | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [doing, setDoing] = useState<"set" | "delete" | null>(null);
  const [failed, setFailed] = useState<Failed[]>([]);
  const late = useDebounced(search.trim());
  const { data, error, loading, reload } = useData<Page<LookupRow>>(`lookup/${key}${query({ search: late, page })}`);
  const usage = useData<Usage>(data?.results.length ? `lookup-usage/${key}?ids=${data.results.map((r) => r.id).join(",")}` : null);
  const back = <Link href="/lookup" className="mb-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-soft hover:text-ink"><ArrowLeft size={16} aria-hidden /> Lists</Link>;
  if (index.error) return <>{back}<Problem>{index.error}</Problem></>;
  if (!index.data) return <>{back}<Card><Loading /></Card></>;
  if (!list) return <>{back}<Empty title="This list does not exist" /></>;
  const edit = can("lookup.edit");
  const first = ["name", "title", "domain", "image_path"];
  const shown = list.fields.filter((f) => !["is_active", "description", "short_name", "website", "latitude", "longitude", "icon"].includes(f.name))
    .sort((a, b) => Number(first.includes(b.name)) - Number(first.includes(a.name))).slice(0, 5);
  const same = list.fields.filter((f) => !f.read_only && !["code", "name", "is_active", "domain", "title", "message", "image_path"].includes(f.name));
  const used = ids.reduce((n, id) => n + (usage.data?.[id]?.students ?? 0), 0);

  async function bulk(body: object) {
    const result = await post<{ changed: number; errors: Failed[] }>(`lookup-bulk/${key}`, { ids, ...body });
    toast(`${count(result.changed, "item")} changed`);
    setFailed(result.errors);
    setIds(result.errors.map((e) => e.id));
    reload();
    usage.reload();
  }
  const quick = async (job: () => Promise<unknown>) => { try { await job(); } catch (e) { toast((e as Error).message); } };
  return (
    <>
      {back}
      <PageHead title={list.label} note={list.description}>
        <Button onClick={() => void quick(() => download(`lookup-export/${key}`, `${key}.csv`))}><Download size={16} aria-hidden /> Export</Button>
        {edit && list.can_add && <><Button onClick={() => setImporting(true)}><Upload size={16} aria-hidden /> Import</Button><Button look="main" onClick={() => setEditing("new")}><Plus size={17} aria-hidden /> Add</Button></>}
      </PageHead>
      <Card flush>
        <div className="p-4"><SearchBox placeholder={`Search ${list.label.toLowerCase()}`} value={search} onChange={(v) => { setSearch(v); setPage(1); }} /></div>
        <Table rows={data?.results} error={error} loading={loading} retry={reload} onOpen={setEditing} ticked={edit ? { ids, set: setIds } : undefined} empty={<Empty title="Nothing here">{search ? "Try a different search." : "Add the first item."}</Empty>}
          columns={[
            ...shown.map((f, i) => ({ head: f.label, cell: (r: LookupRow) => <span className={i === 0 ? "font-semibold" : ""}>{show(f, r[f.name])}</span> })),
            { head: "Used by", cell: (r) => { const u = usage.data?.[r.id]; if (!u) return null; const text = [u.students && count(u.students, "student"), u.other && `${number(u.other)} other`].filter(Boolean).join(", "); return <span className="whitespace-nowrap text-soft">{text || "Nobody"}</span>; } },
            { head: "Visible", cell: (r) => <span onClick={(e) => e.stopPropagation()}><Toggle label={`Visible: ${String(r.name ?? r.id)}`} disabled={!edit} on={!!r.is_active} onChange={async (on) => { try { await patch(`lookup/${key}/${r.id}`, { is_active: on }); toast(on ? "Now visible" : "Now hidden"); } catch (e) { toast((e as Error).message); } reload(); }} /></span> },
          ]} />
        {data && <Pager page={page} count={data.count} per={25} onPage={setPage} />}
      </Card>
      {ids.length > 0 && (
        <div role="region" aria-label="Chosen items" className="rise sticky bottom-20 z-20 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl bg-ink p-2.5 pl-5 text-bg shadow-2xl lg:bottom-5 [&_button]:text-ink">
          <b className="mr-2">{ids.length} chosen</b>
          <Button onClick={() => void quick(() => bulk({ action: "show" }))}>Show</Button><Button onClick={() => void quick(() => bulk({ action: "hide" }))}>Hide</Button>
          {same.length > 0 && <Button onClick={() => setDoing("set")}>Change a field</Button>}
          {list.can_add && can("lookup.delete") && <Button onClick={() => setDoing("delete")}>Delete</Button>}
          <button type="button" aria-label="Clear choice" onClick={() => setIds([])} className="rounded-lg p-2 !text-bg opacity-80 hover:opacity-100"><X size={18} /></button>
        </div>
      )}
      {editing && <LookupForm list={list} row={editing === "new" ? null : editing} close={() => setEditing(null)} saved={() => { reload(); usage.reload(); }} />}
      {importing && <LookupImport list={list} close={() => setImporting(false)} saved={reload} />}
      {doing === "set" && <SetField fields={same} n={ids.length} close={() => setDoing(null)} run={(field, value) => bulk({ action: "set", field, value })} />}
      {doing === "delete" && <ActionDialog danger reason={false} title={`Delete ${count(ids.length, "item")}?`} button="Delete for good" explain={`${used ? `${count(used, "student")} on this page use them. ` : ""}Items still in use are kept and listed. Hiding is safer and can be undone.`} onClose={() => setDoing(null)} run={() => bulk({ action: "delete" })} />}
      {failed.length > 0 && <Dialog title={`${count(failed.length, "item")} did not change`} onClose={() => setFailed([])}><ul className="max-h-80 space-y-2 overflow-y-auto">{failed.map((f) => <li key={f.id}><b>{f.label}</b><span className="block text-soft">{f.error}</span></li>)}</ul></Dialog>}
    </>
  );
}

function SetField({ fields, n, close, run }: { fields: LookupField[]; n: number; close: () => void; run: (field: string, value: unknown) => Promise<unknown> }) {
  const [name, setName] = useState(fields[0].name);
  const [text, setText] = useState("");
  const [on, setOn] = useState(true);
  const [picked, setPicked] = useState<Choice[]>([]);
  const f = fields.find((x) => x.name === name)!;
  const pick = (next: string) => { setName(next); setText(""); setPicked([]); };
  const value = () => f.type === "relation" ? (f.many ? picked.map((p) => p.id) : picked[0]?.id ?? null) : f.type === "bool" ? on : text === "" && (f.type === "int" || f.type === "decimal") ? null : f.type === "int" ? Number(text) : text;
  return (
    <ActionDialog reason={false} title={`Change ${count(n, "item")}`} button="Change all" explain="Every chosen item gets the same value." onClose={close} run={() => run(name, value())}
      extra={<>
        <Field label="Field">{(id) => <Select id={id} value={name} onChange={(e) => pick(e.target.value)}>{fields.map((x) => <option key={x.name} value={x.name}>{x.label}</option>)}</Select>}</Field>
        {f.type === "bool" ? <div className="flex items-center justify-between"><span className="font-semibold">{f.label}</span><Toggle label={f.label} on={on} onChange={setOn} /></div> : <Field label="New value">{(id) => f.type === "relation" && f.related ? <Picker key={name} id={id} source={`lookup/${f.related}`} many={f.many} byCode={f.by_code} value={picked} onChange={setPicked} />
          : f.type === "choice" ? <Select id={id} value={text} onChange={(e) => setText(e.target.value)}><option value="">Choose one</option>{f.choices?.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
          : <Input id={id} type={f.type === "int" || f.type === "decimal" ? "number" : "text"} step={f.type === "decimal" ? "any" : undefined} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
      </>} />
  );
}
