"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui";
import { query, type Page } from "@/lib/api";
import { useData, useDebounced } from "@/lib/use-data";

export type Choice = { id: number | string; name: string };
type Item = Record<string, unknown> & { id: number };
export const nameOf = (item: Item) => String(item.name ?? item.title ?? item.domain ?? item.username ?? item.code ?? item.id);

/** Search-as-you-type picker for rows of another list, or for students. */
export function Picker({ id, source, value, onChange, many, byCode, placeholder }: { id?: string; source: string; value: Choice[]; onChange: (v: Choice[]) => void; many?: boolean; byCode?: boolean; placeholder?: string }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const late = useDebounced(text.trim(), 200);
  const { data } = useData<Page<Item>>(open ? `${source}${query({ search: late, page_size: 8, per_page: 8 })}` : null);
  const options = (data?.results ?? []).map((r) => ({ id: byCode ? String(r.code) : r.id, name: nameOf(r) })).filter((o) => !value.some((v) => v.id === o.id));
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      {value.length > 0 && <ul className="mb-2 flex flex-wrap gap-1.5">{value.map((v) => <li key={v.id} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pr-1.5 pl-3 text-[13px] font-semibold text-brand-ink">{v.name}<button type="button" aria-label={`Remove ${v.name}`} onClick={() => onChange(value.filter((x) => x.id !== v.id))} className="rounded-full p-0.5"><X size={14} /></button></li>)}</ul>}
      {(many || !value.length) && <Input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off" placeholder={placeholder ?? "Type to search"} value={text} onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />}
      {open && (many || !value.length) && (
        <ul id={`${id}-list`} className="absolute inset-x-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-xl">
          {options.map((o) => <li key={o.id}><button type="button" className="w-full rounded-lg px-3 py-2 text-left hover:bg-sunken" onClick={() => { onChange(many ? [...value, o] : [o]); setText(""); setOpen(false); }}>{o.name}</button></li>)}
          {!options.length && <li className="px-3 py-2 text-soft">{data ? "Nothing found" : "Searching…"}</li>}
        </ul>
      )}
    </div>
  );
}
