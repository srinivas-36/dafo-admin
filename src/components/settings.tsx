"use client";

import { useState } from "react";
import { useSession } from "@/components/providers";
import { Badge, Button, Card, Input, Loading, Problem, Toggle } from "@/components/ui";
import { patch } from "@/lib/api";
import { useData } from "@/lib/use-data";

export type Setting = { key: string; group: string; label: string; help: string; type: "int" | "bool"; min: number; max: number; unit: string; advanced: boolean; value: number | boolean; default: number | boolean; can_edit: boolean };

export function SettingsCard({ groups, title, note, skip = [] }: { groups: string[]; title: string; note?: string; skip?: string[] }) {
  const { data, error, reload } = useData<Setting[]>("settings");
  const [more, setMore] = useState(false);
  const items = data?.filter((s) => groups.includes(s.group) && !skip.includes(s.key)) ?? [];
  const advanced = items.filter((s) => s.advanced);
  if (data && !items.length) return null;
  return (
    <Card title={title} note={note}>
      {error ? <Problem retry={reload}>{error}</Problem> : !data ? <Loading rows={3} /> : (
        <div className="divide-y divide-line">
          {items.filter((s) => !s.advanced || more).map((s) => <Row key={`${s.key}:${s.value}`} item={s} saved={reload} />)}
          {advanced.length > 0 && <Button look="quiet" className="mt-3" onClick={() => setMore(!more)}>{more ? "Hide advanced" : `Show ${advanced.length} advanced`}</Button>}
        </div>
      )}
    </Card>
  );
}

function Row({ item, saved }: { item: Setting; saved: () => void }) {
  const { toast } = useSession();
  const [value, setValue] = useState(String(item.value));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(next: number | boolean) {
    setBusy(true);
    setError("");
    try { await patch("settings", { key: item.key, value: next }); toast("Saved. It is in use within 5 seconds."); saved(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const shown = (v: number | boolean) => typeof v === "boolean" ? (v ? "on" : "off") : `${v} ${item.unit}`;
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 py-4 first:pt-0">
      <div className="min-w-56 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">{item.label}{item.value !== item.default && <Badge tone="brand">Changed</Badge>}</p>
        <p className="text-[13px] text-soft">{item.help}</p>
        <p className="text-xs text-faint">Normal: {shown(item.default)}{item.type === "int" && `, allowed: ${item.min} to ${item.max}`}</p>
      </div>
      <div className="flex items-center gap-2">
        {item.type === "bool" ? <Toggle label={item.label} on={!!item.value} disabled={!item.can_edit || busy} onChange={(on) => void save(on)} /> : (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void save(Number(value)); }}>
            <Input aria-label={`${item.label} in ${item.unit}`} type="number" min={item.min} max={item.max} required disabled={!item.can_edit} value={value} onChange={(e) => setValue(e.target.value)} className="!w-24 text-right" />
            <span className="w-16 text-[13px] text-soft">{item.unit}</span>
            {item.can_edit && <Button type="submit" busy={busy} disabled={value === String(item.value) || !value}>Save</Button>}
          </form>
        )}
        {item.can_edit && item.value !== item.default && <Button look="quiet" disabled={busy} onClick={() => void save(item.default)}>Reset</Button>}
      </div>
      {error && <div className="w-full"><Problem>{error}</Problem></div>}
    </div>
  );
}

