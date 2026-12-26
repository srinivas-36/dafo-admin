"use client";

import { useState } from "react";
import { useSession } from "@/components/providers";
import { Picker, type Choice } from "@/components/relation";
import { Area, Badge, Button, Dialog, Field, Input, Problem, Select, Toggle } from "@/components/ui";
import { api, ApiError, patch, post, remove } from "@/lib/api";
import { parseCsv } from "@/lib/format";

export type LookupField = { name: string; label: string; type: "text" | "long" | "int" | "decimal" | "bool" | "choice" | "relation"; related: string | null; many: boolean; by_code: boolean; choices: { value: string; label: string }[] | null; required: boolean; read_only: boolean; nullable: boolean; help: string };
export type Lookup = { key: string; label: string; group: string; description: string; can_add: boolean; count: number; fields: LookupField[] };
export type LookupRow = Record<string, unknown> & { id: number };

/** Lists whose items carry an emoji that the student app shows. */
const EMOJI = ["topics", "chips", "gender-preferences"];
const HELP: Record<string, string> = {
  sort_order: "Smaller numbers come first.",
  hidden_for_countries: "Students from these countries do not see it.",
  domain: "The part after the @, such as rochester.edu.",
  locks_university: "When on, students with this email cannot pick another university.",
  is_listed: "When off, students cannot pick it at sign-up.",
  message: "Keep the parts in {{double brackets}}. They are filled in for each student.",
};

const asChoice = (v: unknown): Choice => typeof v === "object" && v ? { id: (v as Choice).id, name: (v as Choice).name } : { id: v as string, name: String(v) };
const asChoices = (v: unknown): Choice[] => (Array.isArray(v) ? v : v ? [v] : []).map(asChoice);

export function LookupForm({ list, row, close, saved }: { list: Lookup; row: LookupRow | null; close: () => void; saved: () => void }) {
  const { can, toast } = useSession();
  const fields = list.fields.filter((f) => !f.read_only);
  const [form, setForm] = useState<Record<string, unknown>>(() => Object.fromEntries(fields.map((f) => {
    const v = row?.[f.name];
    return [f.name, f.type === "relation" ? asChoices(v) : f.type === "bool" ? (row ? !!v : f.name === "is_active" || f.name === "is_listed") : v ?? ""];
  })));
  const meta = (row?.metadata ?? {}) as Record<string, unknown>;
  const [emoji, setEmoji] = useState(String(meta.emoji ?? ""));
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const edit = can("lookup.edit");
  const uploading = list.key === "avatars" && !row;
  const set = (name: string, value: unknown) => setForm((old) => ({ ...old, [name]: value }));

  async function run(job: () => Promise<unknown>, done: string) {
    setBusy(true);
    setErrors({});
    try { await job(); toast(done); saved(); close(); } catch (e) {
      const known = e instanceof ApiError ? e.fields : {};
      setErrors(fields.some((f) => known[f.name]) ? known : { detail: (e as Error).message });
      setBusy(false);
    }
  }
  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (uploading) {
      const body = new FormData();
      if (file) body.set("file", file);
      body.set("category", String((form.category as Choice[])[0]?.id ?? ""));
      return void run(() => api("avatar-upload", { method: "POST", form: body }), "Added");
    }
    const body: Record<string, unknown> = {};
    for (const f of fields) {
      const v = form[f.name];
      let next: unknown = v;
      if (f.type === "relation") { const ids = (v as Choice[]).map((c) => c.id); next = f.many ? ids : ids[0] ?? null; }
      else if (v === "" && (f.type === "int" || f.type === "decimal")) next = f.nullable ? null : undefined;
      else if (f.type === "int") next = Number(v);
      if (!row && (next === null || next === "")) continue;
      if (row && f.name === "code") continue;
      if (next !== undefined) body[f.name] = next;
    }
    if (EMOJI.includes(list.key) && emoji !== String(meta.emoji ?? "")) body.metadata = { ...meta, emoji: emoji.trim() };
    void run(() => row ? patch(`lookup/${list.key}/${row.id}`, body) : post(`lookup/${list.key}`, body), "Saved");
  }
  return (
    <Dialog side title={row ? `Edit ${String(row.name ?? row.title ?? list.label)}` : `Add to ${list.label}`} onClose={close}>
      <form onSubmit={submit} className="space-y-4">
        {uploading && <Field label="Picture" help="PNG, JPG or WebP, up to 2 MB. A square picture looks best.">{(id) => <input id={id} type="file" required accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />}</Field>}
        <fieldset disabled={!edit} className="space-y-4">
          {fields.filter((f) => !uploading || f.name === "category").map((f) => f.type === "bool" ? (
            <div key={f.name} className="flex items-center justify-between gap-3 rounded-xl bg-sunken px-4 py-3"><span className="font-semibold">{f.label}</span><Toggle label={f.label} disabled={!edit} on={!!form[f.name]} onChange={(on) => set(f.name, on)} /></div>
          ) : (
            <Field key={f.name} label={f.label + (f.required ? "" : " (optional)")} error={errors[f.name]}
              help={f.name === "code" ? (row ? "A code cannot change, because other data refers to it." : "A short, permanent name used by the system. It cannot change later.") : HELP[f.name]}>
              {(id) => f.type === "relation" && f.related ? <Picker id={id} source={`lookup/${f.related}`} many={f.many} byCode={f.by_code} value={form[f.name] as Choice[]} onChange={(v) => set(f.name, v)} />
                : f.type === "choice" ? <Select id={id} required={f.required} value={String(form[f.name])} onChange={(e) => set(f.name, e.target.value)}><option value="">Choose one</option>{f.choices?.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
                : f.type === "long" ? <Area id={id} required={f.required} value={String(form[f.name])} onChange={(e) => set(f.name, e.target.value)} />
                : <Input id={id} required={f.required} type={f.type === "int" || f.type === "decimal" ? "number" : "text"} step={f.type === "decimal" ? "any" : undefined} disabled={f.name === "code" && !!row} value={String(form[f.name])} onChange={(e) => set(f.name, e.target.value)} />}
            </Field>
          ))}
          {EMOJI.includes(list.key) && <Field label="Emoji (optional)">{(id) => <Input id={id} maxLength={8} className="!w-24 text-center text-lg" value={emoji} onChange={(e) => setEmoji(e.target.value)} />}</Field>}
        </fieldset>
        {Object.entries(errors).filter(([k]) => !fields.some((f) => f.name === k)).map(([k, v]) => <Problem key={k}>{v}</Problem>)}
        {edit && <div className="flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button type="submit" look="main" busy={busy}>Save</Button></div>}
        {row && list.can_add && can("lookup.delete") && (
          <div className="mt-6 border-t border-line pt-4">
            {deleting ? <div className="flex flex-wrap items-center gap-2"><span className="flex-1 text-soft">Delete for good? Hiding is safer and can be undone.</span><Button onClick={() => setDeleting(false)}>Keep</Button><Button look="danger" busy={busy} onClick={() => void run(() => remove(`lookup/${list.key}/${row.id}`), "Deleted")}>Delete</Button></div>
              : <Button look="quiet" onClick={() => setDeleting(true)}>Delete this item</Button>}
          </div>
        )}
      </form>
    </Dialog>
  );
}

export function LookupImport({ list, close, saved }: { list: Lookup; close: () => void; saved: () => void }) {
  const { toast } = useSession();
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [check, setCheck] = useState<{ added: number; updated: number; errors: { row: number; error: string }[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const columns = list.fields.filter((f) => !f.read_only);
  async function send(next: Record<string, string>[], commit: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await post<NonNullable<typeof check> & { saved: boolean }>(`lookup-import/${list.key}`, { rows: next, commit });
      setCheck(result);
      if (result.saved) { toast("Imported"); saved(); close(); }
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  return (
    <Dialog wide title={`Import ${list.label.toLowerCase()}`} onClose={close}>
      <div className="space-y-4">
        <p className="text-soft">Choose a CSV file. Rows with a code that already exists are updated; the others are added. Nothing is saved until you confirm.</p>
        <div className="rounded-xl bg-sunken p-4 text-[13px]"><p className="mb-2 font-semibold">Column names for the first row</p><div className="flex flex-wrap gap-1.5">{columns.map((c) => <code key={c.name} className="rounded bg-card px-2 py-0.5">{c.name}{c.required && " *"}</code>)}</div><p className="mt-2 text-soft">* is required. For linked items use their code. Separate several with |.</p></div>
        <input aria-label="CSV file" type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; setCheck(null); if (!f) return; const next = parseCsv(await f.text()); setRows(next); await send(next, false); }} />
        {error && <Problem>{error}</Problem>}
        {busy && <p className="text-soft">Checking every row…</p>}
        {check && !busy && <div className="space-y-3">
          <div className="flex gap-2"><Badge tone="good">{check.added} to add</Badge><Badge tone="brand">{check.updated} to update</Badge><Badge tone={check.errors.length ? "bad" : "plain"}>{check.errors.length} with problems</Badge></div>
          {check.errors.length > 0 && <><p className="font-semibold">Fix these in the file and choose it again:</p><ul className="max-h-52 space-y-1 overflow-y-auto text-[13px]">{check.errors.map((x) => <li key={x.row}><b>Row {x.row}:</b> {x.error}</li>)}</ul></>}
        </div>}
        <div className="flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button look="main" busy={busy} disabled={!check || check.errors.length > 0} onClick={() => void send(rows, true)}>Import {rows.length || ""} rows</Button></div>
      </div>
    </Dialog>
  );
}
