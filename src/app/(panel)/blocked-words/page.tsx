"use client";

import { CheckCircle2, Download, Plus, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/providers";
import { Area, Button, Card, Dialog, Empty, Field, Hint, Input, Loading, PageHead, Problem, SearchBox, Tabs, Toggle } from "@/components/ui";
import { api, patch, post, saveFile } from "@/lib/api";
import { count, csvLine } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Word = { word: string; group: string; on: boolean };
type List = { words: Word[]; groups: string[]; added?: number; skipped?: string[] };

export default function BlockedWordsPage() {
  const { can, toast } = useSession();
  const { data, error, reload } = useData<List>("blocked-words");
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<"all" | "on" | "off">("all");
  const [adding, setAdding] = useState<string | null>(null);
  const [open, setOpen] = useState<Word | null>(null);
  const edit = can("safety.act");
  const term = search.trim().toLowerCase();
  const found = data?.words.filter((w) => w.word.includes(term) && (show === "all" || w.on === (show === "on"))) ?? [];
  const on = data?.words.filter((w) => w.on).length ?? 0;
  const done = (text: string) => { toast(text); reload(); };
  return (
    <>
      <PageHead title="Blocked words" note={data ? `${count(on, "word")} blocked in ${count(data.groups.length, "group")}. This is the only list, so no developer is needed to change it.` : "Words students may not write."}>
        <Button disabled={!data} onClick={() => data && saveFile(new Blob([`\ufeff${[csvLine(["Word", "Group", "Blocked"]), ...data.words.map((w) => csvLine([w.word, w.group, w.on ? "Yes" : "No"]))].join("\n")}`], { type: "text/csv" }), "dafotalk-blocked-words.csv")}><Download size={16} aria-hidden /> Download</Button>
        {edit && <Button look="main" onClick={() => setAdding("")}><Plus size={17} aria-hidden /> Add words</Button>}
      </PageHead>
      {error && !data ? <Problem retry={reload}>{error}</Problem> : !data ? <Card><Loading /></Card> : (
        <div className="space-y-5">
          <TryIt version={data} />
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchBox placeholder="Find a word" value={search} onChange={setSearch} />
            <Tabs value={show} onChange={setShow} items={[{ value: "all", label: "All" }, { value: "on", label: "Blocked" }, { value: "off", label: "Turned off" }]} />
          </div>
          {!found.length && <Card><Empty title="No words found">Try another word, or add it to the list.</Empty></Card>}
          {data.groups.map((g) => ({ g, rows: found.filter((w) => w.group === g) })).filter((x) => x.rows.length).map(({ g, rows }) => (
            <Card key={g} title={g} note={count(rows.length, "word")} action={edit && <Button look="quiet" onClick={() => setAdding(g)}><Plus size={16} aria-hidden /> Add here</Button>}>
              <ul className="flex flex-wrap gap-2">{rows.map((w) => {
                const look = `rounded-full px-3 py-1 text-sm font-semibold ${w.on ? "bg-sunken" : "border border-dashed border-faint text-soft line-through"}`;
                return <li key={w.word}>{edit ? <button type="button" onClick={() => setOpen(w)} className={`${look} hover:text-brand-ink hover:ring-1 hover:ring-brand`}>{w.word}{!w.on && <span className="sr-only"> (turned off)</span>}</button> : <span className={`inline-block ${look}`}>{w.word}</span>}</li>;
              })}</ul>
            </Card>
          ))}
        </div>
      )}
      {adding !== null && data && <AddWords group={adding} groups={data.groups} close={() => setAdding(null)} done={done} />}
      {open && data && <OneWord item={open} groups={data.groups} close={() => setOpen(null)} done={done} />}
    </>
  );
}

function TryIt({ version }: { version: List }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ text: string; version: List; blocked: string[] } | null>(null);
  const [error, setError] = useState("");
  const fresh = result && result.text === text && result.version === version ? result : null;
  return (
    <Card title="Try it" note="Write what a student might write. Common tricks such as f.u.c.k, f*ck and fuuuck are caught too.">
      <form className="flex flex-wrap gap-2.5" onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        try { setResult({ text, version, ...(await post<{ blocked: string[] }>("blocked-words/try", { text })) }); } catch (x) { setError((x as Error).message); }
      }}>
        <Input aria-label="Text to check" className="min-w-0 flex-1 basis-60" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" disabled={!text.trim()}>Check</Button>
      </form>
      <div aria-live="polite" className="empty:hidden mt-3">
        {error ? <Problem>{error}</Problem> : fresh && (fresh.blocked.length ? <Hint icon={ShieldAlert} tone="bad">Blocked because of: {fresh.blocked.join(", ")}</Hint> : <Hint icon={CheckCircle2} tone="good">Allowed. Nothing in the list matches.</Hint>)}
      </div>
    </Card>
  );
}

function GroupField({ value, onChange, groups }: { value: string; onChange: (v: string) => void; groups: string[] }) {
  return <Field label="Group" help="Choose a group or write a new name.">{(id) => <><Input id={id} list={`${id}-groups`} required maxLength={60} value={value} onChange={(e) => onChange(e.target.value)} /><datalist id={`${id}-groups`}>{groups.map((g) => <option key={g} value={g} />)}</datalist></>}</Field>;
}

function AddWords({ group: first, groups, close, done }: { group: string; groups: string[]; close: () => void; done: (text: string) => void }) {
  const [group, setGroup] = useState(first);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog title="Add blocked words" onClose={close}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const r = await post<List>("blocked-words", { group, words });
          done(`${count(r.added ?? 0, "word")} added${r.skipped?.length ? `, ${r.skipped.length} already in the list` : ""}`);
          close();
        } catch (x) { setError((x as Error).message); setBusy(false); }
      }}>
        <Field label="Words or phrases" help="One per line. You can paste a whole list from Word. Words already in the list are skipped.">{(id) => <Area id={id} required rows={8} value={words} onChange={(e) => setWords(e.target.value)} />}</Field>
        <GroupField value={group} onChange={setGroup} groups={groups} />
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button type="submit" look="main" busy={busy} disabled={!words.trim() || !group.trim()}>Add</Button></div>
      </form>
    </Dialog>
  );
}

function OneWord({ item, groups, close, done }: { item: Word; groups: string[]; close: () => void; done: (text: string) => void }) {
  const [on, setOn] = useState(item.on);
  const [group, setGroup] = useState(item.group);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(job: Promise<unknown>, text: string) {
    setBusy(true);
    setError("");
    try { await job; done(text); close(); } catch (x) { setError((x as Error).message); setBusy(false); }
  }
  return (
    <Dialog title={item.word} onClose={close}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run(patch("blocked-words", { word: item.word, on, group }), "Saved"); }}>
        <div className="flex items-center justify-between gap-4"><span><b>Block this word</b><span className="block text-[13px] text-soft">Turn it off to allow it and keep it in the list.</span></span><Toggle label="Block this word" on={on} onChange={setOn} /></div>
        <GroupField value={group} onChange={setGroup} groups={groups} />
        {error && <Problem>{error}</Problem>}
        <div className="flex flex-wrap justify-between gap-2">
          <Button look="danger" disabled={busy} onClick={() => void run(api(`blocked-words?word=${encodeURIComponent(item.word)}`, { method: "DELETE" }), "Removed from the list")}>Remove</Button>
          <Button type="submit" look="main" busy={busy} disabled={!group.trim() || (on === item.on && group.trim() === item.group)}>Save</Button>
        </div>
      </form>
    </Dialog>
  );
}
