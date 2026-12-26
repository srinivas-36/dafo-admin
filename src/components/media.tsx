"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useSession } from "@/components/providers";
import { Button, Dialog, Empty, Field, Input, Loading, Pager, Problem, SearchBox } from "@/components/ui";
import { api, patch, query, remove, type Page } from "@/lib/api";
import { size } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

export type Media = { id: number; url: string; name: string; alt: string; size: number; by: string; at: string };

/** The picture library. With `pick`, clicking a picture chooses it; without, it opens its details. */
export function MediaLibrary({ pick }: { pick?: (item: Media) => void }) {
  const { can, toast } = useSession();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Media | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const late = useDebounced(search.trim());
  const { data, error: failed, reload } = useData<Page<Media>>(`media${query({ search: late, page })}`);
  const edit = can("content.edit") || can("email.edit");
  async function upload(files: File[]) {
    if (!files.length || !edit) return;
    setBusy(true);
    setError("");
    try {
      let last: Media | null = null;
      for (const f of files) { const form = new FormData(); form.set("file", f); last = await api<Media>("media", { method: "POST", form }); }
      toast(files.length === 1 ? "Picture added" : `${files.length} pictures added`);
      if (pick && last && files.length === 1) pick(last);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
    reload();
  }
  return (
    <div className="space-y-4" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void upload([...e.dataTransfer.files]); }}>
      <div className="flex flex-wrap items-center gap-3"><SearchBox placeholder="Search pictures" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        {edit && <><Button look="main" busy={busy} onClick={() => file.current?.click()}><ImagePlus size={17} aria-hidden /> Upload</Button><input ref={file} type="file" aria-label="Picture files" multiple={!pick} accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { void upload([...(e.target.files ?? [])]); e.target.value = ""; }} /></>}</div>
      {(error || failed) && <Problem>{error || failed}</Problem>}
      <div className={`rounded-[18px] border-2 border-dashed p-1 ${over ? "border-brand bg-brand-soft" : "border-transparent"}`}>
        {!data ? !failed && <Loading /> : !data.results.length ? <Empty title={late ? "No pictures found" : "No pictures yet"}>PNG, JPG, WebP or GIF, up to 5 MB. You can also drop files here.</Empty> : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{data.results.map((m) => (
            <li key={m.id}><button type="button" onClick={() => (pick ? pick(m) : setOpen(m))} className="w-full text-left">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.alt} loading="lazy" className="aspect-[4/3] w-full rounded-[14px] border border-line bg-sunken object-cover hover:border-brand" /><span className="mt-1.5 block truncate text-[13.5px] font-semibold">{m.name}</span><span className="text-[13px] text-faint">{size(m.size)}</span>
            </button></li>
          ))}</ul>
        )}
      </div>
      {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      {open && <Details item={open} edit={edit} close={() => setOpen(null)} changed={reload} />}
    </div>
  );
}

function Details({ item, edit, close, changed }: { item: Media; edit: boolean; close: () => void; changed: () => void }) {
  const { toast } = useSession();
  const [alt, setAlt] = useState(item.alt);
  const [error, setError] = useState("");
  async function run(job: () => Promise<unknown>, done: string) { try { await job(); toast(done); changed(); close(); } catch (e) { setError((e as Error).message); } }
  return (
    <Dialog title={item.name} onClose={close}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(() => patch(`media/${item.id}`, { alt }), "Saved"); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.url} alt={item.alt} className="max-h-72 w-full rounded-[14px] bg-sunken object-contain" />
        <Field label="What it shows" help="Read aloud to people who cannot see the picture, and used by Google.">{(id) => <Input id={id} disabled={!edit} maxLength={300} value={alt} onChange={(e) => setAlt(e.target.value)} />}</Field>
        {error && <Problem>{error}</Problem>}
        {edit && <div className="flex justify-between"><Button look="quiet" onClick={() => void run(() => remove(`media/${item.id}`), "Deleted")}><Trash2 size={16} aria-hidden /> Delete</Button><Button type="submit" look="main">Save</Button></div>}
      </form>
    </Dialog>
  );
}

export function MediaDialog({ pick, close }: { pick: (m: Media) => void; close: () => void }) {
  return <Dialog wide title="Choose a picture" onClose={close}><MediaLibrary pick={pick} /></Dialog>;
}
