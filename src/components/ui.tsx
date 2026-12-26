"use client";

import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronsUpDown, Inbox, Search, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Person } from "@/lib/api";
import { number } from "@/lib/format";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export function Button({ look = "plain", busy, className, children, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { look?: "main" | "plain" | "danger" | "quiet"; busy?: boolean }) {
  const looks = {
    main: "bg-brand text-white hover:bg-brand-hover",
    plain: "border border-line bg-card hover:bg-sunken",
    danger: "bg-bad-soft text-bad hover:brightness-95 dark:hover:brightness-125",
    quiet: "text-soft hover:bg-sunken hover:text-ink",
  };
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy}
      className={cx("inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-1.5 text-sm font-bold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50", looks[look], className)}>
      {busy ? "Working…" : children}
    </button>
  );
}

export function Card({ title, note, action, children, className, flush }:
  { title?: ReactNode; note?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cx("min-w-0 rounded-[18px] border border-line bg-card", className)}>
      {title && (
        <header className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-4">
          <div>
            <h2 className="text-[17px] font-bold">{title}</h2>
            {note && <p className="text-[13px] text-soft">{note}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={flush ? "" : cx("px-6 pb-6", !title && "pt-6")}>{children}</div>
    </section>
  );
}

/** The title the open page asked for. Next.js puts its own back when the address changes. */
export const tab = { title: "" };

/** The browser tab title. */
export function useTitle(title: string) {
  useEffect(() => { tab.title = `${title} | DafoTalk Admin`; document.title = tab.title; }, [title]);
}

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  useTitle(title);
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[27px] leading-tight font-extrabold break-words sm:text-[32px]">{title}</h1>
        {note && <p className="mt-1 text-[15px] text-soft">{note}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export type Tone = "good" | "warn" | "bad" | "brand" | "plain";
export function Badge({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) {
  const tones = { good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-brand-soft text-brand-ink", plain: "bg-sunken text-soft" };
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-bold whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

const box = "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm placeholder:text-faint focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25";

export function Field({ label, help, error, children }: { label: string; help?: ReactNode; error?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[13px] font-semibold">{label}</label>
      {children(id)}
      {help && !error && <p className="mt-1 text-xs text-faint">{help}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-bad">{error}</p>}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(box, props.className)} />;
}
export function Area(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} {...props} className={cx(box, props.className)} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(box, "pr-8", props.className)} />;
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cx("relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50", on ? "bg-brand" : "bg-faint/50")}>
      <span className={cx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} />
    </button>
  );
}

export function Tick({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return <input type="checkbox" aria-label={label} checked={on} onChange={(e) => onChange(e.target.checked)} className="block size-[18px] cursor-pointer accent-brand" />;
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden />
      <Input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="!pl-10" />
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-sunken p-1">
      {items.map((item) => (
        <button key={item.value} type="button" aria-pressed={value === item.value} onClick={() => onChange(item.value)}
          className={cx("rounded-[10px] px-3.5 py-1.5 text-[13.5px] font-bold whitespace-nowrap transition", value === item.value ? "bg-card text-ink shadow-sm" : "text-soft hover:text-ink")}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Problem({ children, retry }: { children: ReactNode; retry?: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
      <AlertCircle size={18} className="shrink-0" aria-hidden />
      <span className="flex-1">{children}</span>
      {retry && <Button look="quiet" onClick={retry}>Try again</Button>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 rounded-2xl bg-sunken p-3 text-faint"><Inbox size={22} aria-hidden /></span>
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-soft">{children}</p>}
    </div>
  );
}

export function Loading({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-sunken" />)}
    </div>
  );
}

export type Column<T> = { head: string; cell: (row: T) => ReactNode; className?: string; sort?: string; hidden?: boolean };
/** Which rows are ticked, kept by the page so it survives paging. */
export type Ticked = { ids: number[]; set: (ids: number[]) => void };
export function Table<T extends { id: number }>({ rows, columns, onOpen, empty, error, loading, retry, sort, onSort, ticked }: {
  rows?: T[]; columns: Column<T>[]; onOpen?: (row: T) => void; empty: ReactNode; error?: string; loading?: boolean; retry?: () => void;
  sort?: string; onSort?: (sort: string) => void; ticked?: Ticked;
}) {
  if (error) return <div className="p-5"><Problem retry={retry}>{error}</Problem></div>;
  if (!rows) return <Loading />;
  if (!rows.length) return <>{empty}</>;
  return (
    <div className={cx("overflow-x-auto transition-opacity", loading && "opacity-50")}>
      <table className="w-full text-left">
        <thead>
          <tr className="border-y border-line text-[13px] text-soft">
            {ticked && <th scope="col" className="w-10 py-3 pl-6"><Tick label="Choose all on this page" on={rows.every((r) => ticked.ids.includes(r.id))}
              onChange={(on) => ticked.set(on ? [...new Set([...ticked.ids, ...rows.map((r) => r.id)])] : ticked.ids.filter((id) => !rows.some((r) => r.id === id)))} /></th>}
            {columns.map((c) => {
              const way = c.sort && sort?.replace("-", "") === c.sort ? (sort.startsWith("-") ? "descending" : "ascending") : undefined;
              return (
                <th key={c.head} scope="col" aria-sort={way} className={cx("px-4 py-3 font-semibold whitespace-nowrap first:pl-6 last:pr-6", c.className)}>
                  {c.sort && onSort ? <button type="button" className={cx("inline-flex items-center gap-1 hover:text-ink", way && "text-ink")} onClick={() => onSort(way === "ascending" ? `-${c.sort}` : c.sort!)}>
                    {c.head}{way === "ascending" ? <ArrowUp size={14} aria-hidden /> : way ? <ArrowDown size={14} aria-hidden /> : <ChevronsUpDown size={14} className="opacity-50" aria-hidden />}
                  </button> : c.head}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={cx("border-b border-line last:border-0", onOpen && "cursor-pointer hover:bg-sunken/50", ticked?.ids.includes(row.id) && "bg-brand-soft/50")} onClick={onOpen && (() => onOpen(row))}>
              {ticked && <td className="w-10 pl-6" onClick={(e) => e.stopPropagation()}><Tick label={`Choose row ${row.id}`} on={ticked.ids.includes(row.id)} onChange={(on) => ticked.set(on ? [...ticked.ids, row.id] : ticked.ids.filter((id) => id !== row.id))} /></td>}
              {columns.map((c, i) => (
                <td key={c.head} className={cx("px-4 py-3 align-middle first:pl-6 last:pr-6", c.className)}>
                  {i === 0 && onOpen
                    ? <button type="button" className="text-left" onClick={(e) => { e.stopPropagation(); onOpen(row); }}>{c.cell(row)}</button>
                    : c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, count, per, onPage }: { page: number; count: number; per: number; onPage: (p: number) => void }) {
  const last = Math.max(1, Math.ceil(count / per));
  if (!count) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-3 text-[13px] text-soft">
      <span>{number((page - 1) * per + 1)} to {number(Math.min(page * per, count))} of {number(count)}</span>
      {last > 1 && (
        <div className="flex gap-2">
          <Button disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ArrowLeft size={16} /></Button>
          <Button disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Next page"><ArrowRight size={16} /></Button>
        </div>
      )}
    </div>
  );
}

/** Centre dialog or side panel. Native <dialog>, so focus stays inside and Escape closes it. */
export function Dialog({ title, onClose, children, side, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; side?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={cx("bg-card p-0 text-ink shadow-2xl backdrop:bg-black/45", side
        ? "slide mt-0 mr-0 mb-0 ml-auto h-dvh max-h-none w-full max-w-xl border-l border-line"
        : cx("rise m-auto max-h-[92dvh] w-[calc(100%-2rem)] rounded-[20px] border border-line", wide ? "max-w-3xl" : "max-w-md"))}>
      <div className="flex max-h-[inherit] min-h-full flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-card px-6 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-soft hover:bg-sunken"><X size={18} /></button>
        </header>
        <div className={cx("flex-1 p-6", side && "grid")}>{children}</div>
      </div>
    </dialog>
  );
}

/** Asks for a reason (and optional typed text) before a risky action. */
export function ActionDialog({ title, explain, button, danger, typed, reason = true, reasonLabel = "Reason (kept in the audit log)", extra, onClose, run }: {
  title: string; explain: ReactNode; button: string; danger?: boolean; typed?: string; reason?: boolean; reasonLabel?: string; extra?: ReactNode;
  onClose: () => void; run: (reason: string) => Promise<unknown>;
}) {
  const [why, setWhy] = useState("");
  const [match, setMatch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await run(why);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="text-soft">{explain}</div>
        {extra}
        {reason && <Field label={reasonLabel}>{(id) => <Area id={id} required rows={3} maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} />}</Field>}
        {typed && <Field label={`Type ${typed} to confirm`}>{(id) => <Input id={id} autoComplete="off" value={match} onChange={(e) => setMatch(e.target.value)} />}</Field>}
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look={danger ? "danger" : "main"} busy={busy} disabled={(reason && !why.trim()) || (!!typed && match !== typed)}>{button}</Button>
        </div>
      </form>
    </Dialog>
  );
}

const showable = (photo?: string | null) => !!photo && (photo.startsWith("/media/") || photo.startsWith("http"));
export function Avatar({ name, photo, size = 32 }: { name: string; photo?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (showable(photo) && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo!} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)} className="shrink-0 rounded-full bg-brand-soft object-cover" style={{ width: size, height: size }} />;
  }
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-ink" style={{ width: size, height: size, fontSize: size * 0.4 }}>{name[0]?.toUpperCase()}</span>;
}

export function PersonLink({ person, link = true, size = 32 }: { person: Person; link?: boolean; size?: number }) {
  if (!person) return <span className="text-faint">Nobody</span>;
  const inner = <span className="inline-flex min-w-0 items-center gap-2.5 font-semibold"><Avatar name={person.username} photo={person.photo} size={size} /><span className="truncate">{person.username}</span></span>;
  return link ? <Link href={`/users/${person.id}`} onClick={(e) => e.stopPropagation()} className="min-w-0 hover:underline">{inner}</Link> : inner;
}

const TONES: Record<Tone, string> = { good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", brand: "bg-brand-soft text-brand-ink", plain: "bg-sunken text-soft" };
export function IconBox({ icon: Icon, tone = "plain", size = 42 }: { icon: LucideIcon; tone?: Tone; size?: number }) {
  return <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-[13px]", TONES[tone])} style={{ width: size, height: size }}><Icon size={size * 0.5} /></span>;
}

export function Hint({ icon: Icon, tone = "brand", children, action }: { icon: LucideIcon; tone?: Tone; children: ReactNode; action?: ReactNode }) {
  return <div className={cx("flex flex-wrap items-start gap-3 rounded-[14px] px-4 py-3 font-semibold", TONES[tone])}><Icon size={19} className="mt-0.5 shrink-0" aria-hidden /><div className="min-w-48 flex-1">{children}</div>{action}</div>;
}

/** A button that opens a small panel under it. Closes on Escape or a click elsewhere. */
export function Pop({ label, children, align = "left", look = "plain" }: { label: ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; look?: "plain" | "quiet" | "main" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("mousedown", away);
    addEventListener("keydown", key);
    return () => { removeEventListener("mousedown", away); removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button look={look} aria-expanded={open} onClick={() => setOpen(!open)}>{label}</Button>
      {open && <div className={cx("rise absolute top-full z-30 mt-2 max-h-[70vh] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-line bg-card p-3 shadow-2xl", align === "right" ? "right-0" : "left-0")}>{children(() => setOpen(false))}</div>}
    </div>
  );
}
