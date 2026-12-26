"use client";

import { ArrowDown, ArrowUp, Info, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/providers";
import { ActionDialog, Area, Badge, Button, Card, Input, Loading, Problem } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { when } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Section = { title: string; body: string };
type Entry = { key: string; title: string; help: string; kind: "list" | "document"; draft: (string | Section)[]; published: unknown; version: number; published_at: string | null; changed: boolean; versions: { version: number; by: string; at: string }[] };

export function SiteText() {
  const { data, error, reload } = useData<Entry[]>("content");
  const [key, setKey] = useState("");
  const entry = data?.find((e) => e.key === key) ?? data?.[0];
  return (
    <>
      <p className="mb-5 flex gap-3 rounded-xl bg-warn-soft px-4 py-3 text-warn"><Info size={18} className="mt-0.5 shrink-0" aria-hidden /><span>What you publish appears within about a minute. <b>Report reasons</b> and the two <b>student app</b> documents show in the app; the other two show on the company website. Use <code>[contact]</code> on its own line to show the company contact card. Start list lines with <code>- </code>.</span></p>
      {error && <Problem retry={reload}>{error}</Problem>}
      {!data && !error && <Card><Loading /></Card>}
      {data && entry && (
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <nav aria-label="Content" className="flex gap-1 overflow-x-auto lg:flex-col">
            {data.map((e) => <button key={e.key} type="button" aria-pressed={e.key === entry.key} onClick={() => setKey(e.key)} className={`rounded-xl px-4 py-2.5 text-left font-semibold whitespace-nowrap ${e.key === entry.key ? "bg-brand-soft text-brand-ink" : "text-soft hover:bg-sunken"}`}>{e.title}</button>)}
          </nav>
          <Editor key={`${entry.key}:${JSON.stringify(entry.draft).length}:${entry.version}:${entry.versions.length}`} entry={entry} saved={reload} />
        </div>
      )}
    </>
  );
}

function Editor({ entry, saved }: { entry: Entry; saved: () => void }) {
  const { can, toast } = useSession();
  const [items, setItems] = useState(entry.draft);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState<number | null>(null);
  const edit = can("content.edit");
  const dirty = JSON.stringify(items) !== JSON.stringify(entry.draft);
  const change = (i: number, value: string | Section) => setItems(items.map((x, n) => (n === i ? value : x)));
  const move = (i: number, by: number) => { const next = [...items]; [next[i], next[i + by]] = [next[i + by], next[i]]; setItems(next); };
  async function save(publish: boolean) {
    setBusy(true);
    setError("");
    try {
      await patch(`content/${entry.key}`, { draft: items });
      if (publish) await post(`content/${entry.key}`, { action: "publish" });
      toast(publish ? "Published" : "Draft saved");
      saved();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="space-y-5">
      <Card title={entry.title} note={entry.help} action={entry.version === 0 ? <Badge>Never published</Badge> : dirty || entry.changed ? <Badge tone="warn">Unpublished changes</Badge> : <Badge tone="good">Published {when(entry.published_at)}</Badge>}>
        <fieldset disabled={!edit} className="space-y-3">
          {items.map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="flex-1 space-y-2">
                {typeof item === "string" ? <Input aria-label={`Item ${i + 1}`} maxLength={200} value={item} onChange={(e) => change(i, e.target.value)} /> : <>
                  <Input aria-label={`Section ${i + 1} title`} placeholder="Section title" className="font-semibold" value={item.title} onChange={(e) => change(i, { ...item, title: e.target.value })} />
                  <Area aria-label={`Section ${i + 1} text`} placeholder="Text" rows={6} value={item.body} onChange={(e) => change(i, { ...item, body: e.target.value })} />
                </>}
              </div>
              {edit && <div className="flex">
                <Button look="quiet" className="!px-2" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} /></Button>
                <Button look="quiet" className="!px-2" aria-label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} /></Button>
                <Button look="quiet" className="!px-2" aria-label="Remove" onClick={() => setItems(items.filter((_, n) => n !== i))}><Trash2 size={16} /></Button>
              </div>}
            </div>
          ))}
          {!items.length && <p className="text-soft">Nothing written yet.</p>}
          {edit && <Button onClick={() => setItems([...items, entry.kind === "list" ? "" : { title: "", body: "" }])}><Plus size={16} /> Add {entry.kind === "list" ? "item" : "section"}</Button>}
        </fieldset>
        {error && <div className="mt-4"><Problem>{error}</Problem></div>}
        {edit && <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4"><Button busy={busy} disabled={!dirty} onClick={() => void save(false)}>Save draft</Button><Button look="main" busy={busy} disabled={!items.length || (!dirty && !entry.changed)} onClick={() => void save(true)}>Publish</Button></div>}
      </Card>
      {entry.versions.length > 0 && <Card title="Earlier versions" flush><ul>{entry.versions.map((v) => <li key={v.version} className="flex items-center gap-3 border-t border-line px-5 py-3"><span className="flex-1"><b>Version {v.version}</b> <span className="text-soft">by {v.by}, {when(v.at)}</span></span>{edit && <Button onClick={() => setRestoring(v.version)}>Use as draft</Button>}</li>)}</ul></Card>}
      {restoring && <ActionDialog reason={false} title={`Use version ${restoring}?`} button="Use as draft" explain="This replaces the current draft. Nothing is published until you press Publish." onClose={() => setRestoring(null)} run={async () => { await post(`content/${entry.key}`, { action: "restore", version: restoring }); toast("Draft replaced"); saved(); }} />}
    </div>
  );
}
