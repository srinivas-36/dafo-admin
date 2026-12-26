"use client";

import { useState } from "react";
import { useSession } from "@/components/providers";
import { Picker, type Choice } from "@/components/relation";
import { ActionDialog, Badge, Button, Dialog, Field, Input, Loading, Problem, Select, Toggle } from "@/components/ui";
import { ApiError, patch, post } from "@/lib/api";
import { csvLine, parseCsv } from "@/lib/format";
import { saveFile } from "@/lib/api";
import { useData } from "@/lib/use-data";

export type Tag = { id: number; name: string; tone: string };
export const tagTone = (tone: string) => (["good", "warn", "bad", "brand"].includes(tone) ? tone : "plain") as "good";
export const Tags = ({ tags }: { tags: Tag[] }) => <>{tags.map((t) => <Badge key={t.id} tone={tagTone(t.tone)}>{t.name}</Badge>)}</>;

export function SuspendDialog({ name, close, run }: { name: string; close: () => void; run: (reason: string, days: number) => Promise<unknown> }) {
  const [days, setDays] = useState("7");
  return (
    <ActionDialog danger title={`Suspend ${name}?`} button="Suspend" explain="Their call and search end now, they are signed out, and they cannot sign in or be matched." onClose={close} run={(reason) => run(reason, Number(days))}
      extra={<Field label="How long">{(f) => <Select id={f} value={days} onChange={(e) => setDays(e.target.value)}><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="0">Until someone restores them</option></Select>}</Field>} />
  );
}

/* --- add and edit ------------------------------------------------------------- */

type FormField = { name: string; type: string; label?: string; required?: boolean; search?: string; options?: { value: string; label: string }[]; help_text?: string; max_length?: number };
type Values = Record<string, unknown>;
const NAMES: Record<string, string> = {
  username: "Username", display_name: "Name shown", real_name: "Real name", university: "University", subject: "Course", academic_level: "Study level", graduation_year: "Graduation year",
  country_of_origin: "From", country_of_study: "Studying in", age_bracket: "Age", gender: "Gender", gender_preference: "Prefers to talk to", languages: "Languages", topics: "Topics", roles: "Sign-up roles", bio: "About",
};
const ORDER = ["display_name", "username", "real_name", "university", "academic_level", "subject", "graduation_year", "country_of_origin", "country_of_study", "languages", "topics", "age_bracket", "gender", "gender_preference"];
const label = (f: FormField) => NAMES[f.name] ?? f.label ?? f.name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const place = (name: string) => { const i = ORDER.indexOf(name); return i < 0 ? 99 : i; };

/** Add a student, or edit one. The fields and rules are the same as in the student's own form. */
export function StudentForm({ id, close, saved }: { id?: number; close: () => void; saved: (id: number) => void }) {
  const fields = useData<FormField[]>("users/form");
  const now = useData<{ values: Values; labels: { university: string } }>(id ? `users/${id}/profile` : null);
  const ready = fields.data && (!id || now.data);
  const error = fields.error ?? now.error;
  return (
    <Dialog side title={id ? "Edit student" : "Add a student"} onClose={close}>
      {error ? <Problem>{error}</Problem> : !ready ? <Loading /> : <Form id={id} fields={[...fields.data!].sort((a, b) => place(a.name) - place(b.name))} values={now.data?.values ?? {}} university={now.data?.labels.university ?? ""} close={close} saved={saved} />}
    </Dialog>
  );
}

function Form({ id, fields, values, university, close, saved }: { id?: number; fields: FormField[]; values: Values; university: string; close: () => void; saved: (id: number) => void }) {
  const { toast } = useSession();
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState(true);
  const [full, setFull] = useState(true);
  const [form, setForm] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.name, values[f.name] ?? (f.type === "multi_select" ? [] : f.type === "boolean" ? false : "")])));
  const [school, setSchool] = useState<Choice[]>(form.university ? [{ id: String(form.university), name: university || String(form.university) }] : []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (name: string, value: unknown) => setForm((old) => ({ ...old, [name]: value }));
  const shown = full ? fields : fields.filter((f) => f.name === "username" || f.name === "display_name");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    const profile: Values = {};
    for (const f of shown) {
      const next = f.name === "university" ? school[0]?.id ?? "" : form[f.name];
      const old = values[f.name] ?? (f.type === "multi_select" ? [] : f.type === "boolean" ? false : "");
      if (JSON.stringify(next) === JSON.stringify(old)) continue;
      profile[f.name] = next === "" ? (f.type === "text" ? "" : null) : f.type === "integer" || f.type === "number" ? Number(next) : next;
    }
    try {
      if (id) {
        if (Object.keys(profile).length) await patch(`users/${id}/profile`, { profile });
        toast("Saved");
        saved(id);
        close();
      } else {
        const made = await post<{ id: number; invited: boolean; invite_error: string }>("users", { email, profile, invite });
        toast(made.invite_error ? "Added, but the invitation email could not be sent" : made.invited ? "Added and invited" : "Added");
        saved(made.id); // Opens their page, so the panel must not change the address after it.
      }
    } catch (e) {
      const known = e instanceof ApiError ? e.fields : {};
      setErrors(Object.keys(known).length ? known : { detail: (e as Error).message });
      setBusy(false);
    }
  }
  const other = Object.entries(errors).filter(([k]) => k !== "email" && !shown.some((f) => f.name === k));
  return (
    <form onSubmit={submit} className="flex h-full flex-col gap-5">
      {!id && <>
        <Field label="University email" error={errors.email} help="They sign in with a code sent here. You never see or set a password.">{(f) => <Input id={f} type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-sunken px-4 py-3"><span><b className="block">Send an invitation email</b><span className="text-[13px] text-soft">Tells them how to sign in.</span></span><Toggle label="Send an invitation email" on={invite} onChange={setInvite} /></div>
        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-sunken px-4 py-3"><span><b className="block">Fill in their profile now</b><span className="text-[13px] text-soft">When off, they do it themselves after signing in.</span></span><Toggle label="Fill in their profile now" on={full} onChange={setFull} /></div>
      </>}
      {shown.map((f) => f.type === "boolean" ? (
        <div key={f.name} className="flex items-center justify-between gap-3"><span className="font-semibold">{label(f)}</span><Toggle label={label(f)} on={!!form[f.name]} onChange={(on) => set(f.name, on)} /></div>
      ) : f.type === "multi_select" ? (
        <fieldset key={f.name}>
          <legend className="mb-2 text-[13px] font-semibold">{label(f)}{!f.required && " (optional)"}</legend>
          <Chips options={f.options ?? []} value={form[f.name] as string[]} onChange={(v) => set(f.name, v)} />
          {errors[f.name] && <p role="alert" className="mt-1 text-xs font-medium text-bad">{errors[f.name]}</p>}
        </fieldset>
      ) : (
        <Field key={f.name} label={label(f) + (f.required ? "" : " (optional)")} error={errors[f.name]}>
          {(x) => f.search ? <Picker id={x} source={f.search} byCode value={school} onChange={setSchool} placeholder="Type a university name" />
            : f.type === "select" ? <Select id={x} required={f.required} value={String(form[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)}><option value="">Choose one</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
            : <Input id={x} required={f.required} type={f.type === "integer" || f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} maxLength={f.max_length} value={String(form[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} />}
        </Field>
      ))}
      {other.map(([k, v]) => <Problem key={k}>{k === "detail" || k === "non_field_errors" ? v : `${NAMES[k] ?? k}: ${v}`}</Problem>)}
      <div className="sticky bottom-0 -mx-6 mt-auto -mb-6 flex justify-end gap-2 border-t border-line bg-card px-6 py-4"><Button onClick={close}>Cancel</Button><Button type="submit" look="main" busy={busy}>{id ? "Save" : "Add student"}</Button></div>
    </form>
  );
}

function Chips({ options, value, onChange }: { options: { value: string; label: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("");
  const long = options.length > 16;
  const shown = long ? options.filter((o) => value.includes(o.value) || (text && o.label.toLowerCase().includes(text.toLowerCase()))).slice(0, 24) : options;
  return (
    <div className="space-y-2">
      {long && <Input type="search" aria-label="Search choices" placeholder={`Search ${options.length} choices`} value={text} onChange={(e) => setText(e.target.value)} />}
      <div className="flex flex-wrap gap-1.5">{shown.map((o) => {
        const on = value.includes(o.value);
        return <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${on ? "bg-brand text-white" : "bg-sunken text-soft hover:text-ink"}`}>{o.label}</button>;
      })}</div>
    </div>
  );
}

/* --- import ------------------------------------------------------------------- */

type Check = { added: number; errors: { row: number; error: string }[]; saved: boolean };
export function StudentImport({ close, saved }: { close: () => void; saved: () => void }) {
  const { toast } = useSession();
  const { data: fields } = useData<FormField[]>("users/form");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const columns = [{ name: "email", required: true }, ...[...(fields ?? [])].sort((a, b) => place(a.name) - place(b.name)).map((f) => ({ name: f.name, required: !!f.required }))];
  async function send(next: Record<string, string>[], commit: boolean) {
    setBusy(true);
    setError("");
    try {
      const result = await post<Check>("users/import", { rows: next, commit });
      setCheck(result);
      if (result.saved) { toast(`${result.added} students added`); saved(); close(); }
    } catch (e) { setError((e as Error).message); setCheck(null); }
    setBusy(false);
  }
  return (
    <Dialog wide title="Import students" onClose={close}>
      <div className="space-y-5">
        <ol className="grid gap-4 sm:grid-cols-3">
          <li><b>1. Get the template</b><p className="mb-2 text-[13px] text-soft">Open it in Excel or Google Sheets.</p><Button disabled={!fields} onClick={() => saveFile(new Blob([`\ufeff${csvLine(columns.map((c) => c.name))}\n`], { type: "text/csv" }), "students-template.csv")}>Download template</Button></li>
          <li><b>2. Fill it in</b><p className="text-[13px] text-soft">One student per row. Names such as &quot;India&quot; work. Put | between several languages or topics.</p></li>
          <li><b>3. Choose the file</b><p className="text-[13px] text-soft">Save it as CSV. Every row is checked first, and nothing is added until you confirm.</p></li>
        </ol>
        <details className="rounded-[14px] bg-sunken px-4 py-3"><summary className="font-semibold">Column names</summary><div className="mt-2 flex flex-wrap gap-1.5">{columns.map((c) => <code key={c.name} className="rounded bg-card px-2 py-0.5 text-[13px]">{c.name}{c.required && " *"}</code>)}</div><p className="mt-2 text-[13px] text-soft">email is always needed. The others marked * are needed as soon as a row has profile details.</p></details>
        <input aria-label="CSV file" type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; setCheck(null); setError(""); if (!f) return; const next = parseCsv(await f.text()); setRows(next); if (next.length) await send(next, false); else setError("This file has no rows under the column names."); }} />
        {error && <Problem>{error}</Problem>}
        {busy && <p className="text-soft">Checking {rows.length} rows…</p>}
        {check && !busy && <div className="space-y-3">
          <div className="flex gap-2"><Badge tone="good">{check.added} ready to add</Badge>{check.errors.length > 0 && <Badge tone="bad">{check.errors.length} with problems</Badge>}</div>
          {check.errors.length > 0 && <><p className="font-semibold">Fix these in the file and choose it again:</p><ul className="max-h-52 space-y-1 overflow-y-auto text-[13px]">{check.errors.map((x) => <li key={x.row}><b>Row {x.row}:</b> {x.error}</li>)}</ul></>}
        </div>}
        <div className="flex justify-end gap-2"><Button onClick={close}>Cancel</Button><Button look="main" busy={busy} disabled={!check || check.errors.length > 0} onClick={() => void send(rows, true)}>Add {rows.length || ""} students</Button></div>
      </div>
    </Dialog>
  );
}

/* --- filters ------------------------------------------------------------------ */

export type Filters = Record<string, string>;
type Option = { value: number; label: string };
type Options = Record<"country" | "level" | "subject" | "language" | "topic", Option[]>;
const CHOICES: { key: string; label: string; options: [string, string][] }[] = [
  { key: "status", label: "Account", options: [["active", "Active"], ["suspended", "Suspended"], ["incomplete", "No profile yet"], ["deleted", "Details removed"]] },
  { key: "activity", label: "Activity", options: [["active_7", "Active in the last 7 days"], ["quiet_30", "Quiet for 30 days"], ["called", "Has talked"], ["never_called", "Never talked"], ["searched_never_called", "Searched but never talked"], ["never_searched", "Never searched"]] },
  { key: "reported", label: "Reports", options: [["yes", "Reported at least once"], ["no", "Never reported"]] },
];
const LISTS: { key: string; from: keyof Options; label: string }[] = [
  { key: "country", from: "country", label: "From" }, { key: "study_country", from: "country", label: "Studying in" }, { key: "level", from: "level", label: "Study level" },
  { key: "subject", from: "subject", label: "Course" }, { key: "language", from: "language", label: "Language" }, { key: "topic", from: "topic", label: "Topic" },
];

/** The same filters everywhere: the student list, push messages and email. */
export function StudentFilters({ value, onChange }: { value: Filters; onChange: (v: Filters) => void }) {
  const { can } = useSession();
  const { data } = useData<Options>("student-filters");
  const tags = useData<Tag[]>(can("users.view") ? "tags" : null).data;
  const uni = useData<{ id: number; name: string }[]>(value.university ? `universities?id=${value.university}` : null).data?.[0];
  const set = (key: string, next: string) => { const out = { ...value }; if (next) out[key] = next; else delete out[key]; onChange(out); };
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {CHOICES.map((c) => <Field key={c.key} label={c.label}>{(id) => <Select id={id} value={value[c.key] ?? ""} onChange={(e) => set(c.key, e.target.value)}><option value="">Any</option>{c.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>}</Field>)}
      <Field label="University">{(id) => <Picker id={id} source="universities" value={value.university ? [{ id: value.university, name: uni?.name ?? "…" }] : []} onChange={(v) => set("university", String(v[0]?.id ?? ""))} placeholder="Any" />}</Field>
      {LISTS.map((l) => <Field key={l.key} label={l.label}>{(id) => <Select id={id} value={value[l.key] ?? ""} onChange={(e) => set(l.key, e.target.value)}><option value="">Any</option>{data?.[l.from].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>}</Field>)}
      {tags && tags.length > 0 && <Field label="Tag">{(id) => <Select id={id} value={value.tag ?? ""} onChange={(e) => set("tag", e.target.value)}><option value="">Any</option>{tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>}
      <Field label="Joined from">{(id) => <Input id={id} type="date" value={value.joined_from ?? ""} onChange={(e) => set("joined_from", e.target.value)} />}</Field>
      <Field label="Joined until">{(id) => <Input id={id} type="date" value={value.joined_to ?? ""} onChange={(e) => set("joined_to", e.target.value)} />}</Field>
    </div>
  );
}
