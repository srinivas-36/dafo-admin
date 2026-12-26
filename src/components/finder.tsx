"use client";

import { Ban, CalendarDays, CornerDownLeft, FileText, LogOut, Mail, Moon, PenLine, RotateCcw, Search, ShieldAlert, SquareArrowOutUpRight, Upload, UserPlus, Bell, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SuspendDialog } from "@/components/people";
import { useSession } from "@/components/providers";
import { allowed, flipTheme, NAV } from "@/components/shell";
import { ActionDialog, Avatar, IconBox } from "@/components/ui";
import { post, query, type Page } from "@/lib/api";
import { useData, useDebounced } from "@/lib/use-data";

type Found = { id: number; username: string; display_name: string; university: string | null; photo: string | null; is_active: boolean; deleted: boolean };
type Row = { key: string; title: string; note?: string; image: ReactNode; run: () => void };
type Verb = "suspend" | "restore" | "sign_out";
const VERBS: { word: RegExp; verb: Verb; label: (name: string) => string; icon: LucideIcon }[] = [
  { word: /^(suspend|ban)\s+/i, verb: "suspend", label: (n) => `Suspend ${n}`, icon: Ban },
  { word: /^(restore|unsuspend|unban)\s+/i, verb: "restore", label: (n) => `Restore ${n}`, icon: RotateCcw },
  { word: /^sign ?out\s+/i, verb: "sign_out", label: (n) => `Sign out ${n} everywhere`, icon: LogOut },
];
const COMMANDS: { title: string; words: string; icon: LucideIcon; href: string; needs: string }[] = [
  { title: "Add a student", words: "new create user", icon: UserPlus, href: "/users?add=1", needs: "users.edit" },
  { title: "Import students from a spreadsheet", words: "csv upload users", icon: Upload, href: "/users?import=1", needs: "users.edit" },
  { title: "See who joined and called, date by date", words: "daily day signups calls numbers report", icon: CalendarDays, href: "/analytics?view=daily", needs: "analytics.view" },
  { title: "Change the blocked words", words: "moderation banned bad words profanity list", icon: ShieldAlert, href: "/blocked-words", needs: "safety.view" },
  { title: "Write a blog post", words: "new create article content", icon: PenLine, href: "/content?new=post", needs: "content.edit" },
  { title: "Create a website page", words: "new html content faq announcement", icon: FileText, href: "/content?new=page", needs: "content.edit" },
  { title: "Write an email to many people", words: "new campaign newsletter", icon: Mail, href: "/messages?tab=email&new=1", needs: "email.edit" },
  { title: "Send a push message", words: "new notification", icon: Bell, href: "/messages?tab=push&new=1", needs: "push.send" },
];

/** Ctrl K. Type a name to open it, or "suspend sam" to act. Actions always ask before they run. */
export function Finder({ close, go }: { close: () => void; go: (href: string) => void }) {
  const { can, toast } = useSession();
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [acting, setActing] = useState<{ verb: Verb; person: Found } | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const action = can("users.suspend") ? VERBS.find((v) => v.word.test(text)) : undefined;
  const term = (action ? text.replace(action.word, "") : text).trim();
  const late = useDebounced(term, 200);
  const people = useData<Page<Found>>(late.length > 1 && can("users.view") ? `users${query({ search: late, per_page: 6 })}` : null);
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);

  const low = term.toLowerCase();
  const hit = (words: string) => low.split(/\s+/).every((w) => words.toLowerCase().includes(w));
  const face = (u: Found) => <Avatar name={u.username} photo={u.photo} size={40} />;
  const found = late === term && late.length > 1 ? people.data?.results ?? [] : [];
  const sections: { title: string; rows: Row[] }[] = action ? [{ title: "Do this", rows: found.filter((u) => !u.deleted && (action.verb === "suspend" ? u.is_active : action.verb === "restore" ? !u.is_active : true)).map((u) => ({
    key: `a${u.id}`, title: action.label(u.username), note: [u.display_name, u.university].filter(Boolean).join(", "), image: face(u), run: () => setActing({ verb: action.verb, person: u }),
  })) }] : [
    { title: "Students", rows: found.map((u) => ({ key: `u${u.id}`, title: u.username, note: [u.display_name, u.university, !u.is_active && "suspended"].filter(Boolean).join(", "), image: face(u), run: () => go(`/users/${u.id}`) })) },
    { title: "Do", rows: [
      ...COMMANDS.filter((c) => can(c.needs) && hit(`${c.title} ${c.words}`)).slice(0, term ? 5 : 4).map((c) => ({ key: c.title, title: c.title, image: <IconBox icon={c.icon} tone="brand" size={40} />, run: () => go(c.href) })),
      ...(term && hit("switch light dark theme mode") ? [{ key: "theme", title: "Switch light or dark", image: <IconBox icon={Moon} size={40} />, run: () => { flipTheme(); close(); } }] : []),
    ] },
    { title: "Open", rows: NAV.flatMap((g) => g.items.filter((i) => allowed(i, can) && hit(`${i.label} ${g.group}`)).map((i) => ({ key: i.href, title: i.label, note: g.group, image: <IconBox icon={SquareArrowOutUpRight} size={40} />, run: () => go(i.href) }))).slice(0, 6) },
  ];
  const rows = sections.flatMap((s) => s.rows);
  const chosen = Math.min(at, rows.length - 1);

  if (acting) {
    const { verb, person } = acting;
    if (verb === "suspend") return <SuspendDialog name={person.username} close={close} run={async (reason, days) => { await post(`users/${person.id}/suspend`, { reason, days }); toast(`${person.username} is suspended`); }} />;
    return <ActionDialog title={VERBS.find((v) => v.verb === verb)!.label(person.username) + "?"} button={verb === "restore" ? "Restore" : "Sign out"} reason={verb === "restore"}
      explain={verb === "restore" ? "They can sign in and be matched again straight away." : "They need to sign in again on every device."} onClose={close}
      run={async (reason) => { await post(`users/${person.id}/${verb}`, { reason }); toast("Done"); }} />;
  }
  return (
    <dialog ref={ref} aria-label="Find anyone or do anything" onCancel={(e) => { e.preventDefault(); close(); }} onMouseDown={(e) => { if (e.target === ref.current) close(); }}
      className="rise mx-auto mt-[12vh] mb-auto w-[calc(100%-2rem)] max-w-[660px] rounded-[20px] border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-[#0d0818]/65">
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search size={21} className="text-faint" aria-hidden />
        <input autoFocus role="combobox" aria-expanded aria-controls="finder" aria-label="Find anyone or do anything" placeholder='Try a name, a page, or "suspend sam"' value={text}
          className="w-full bg-transparent py-5 text-lg font-semibold !outline-none placeholder:font-medium placeholder:text-faint"
          onChange={(e) => { setText(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(rows.length - 1, chosen + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(0, chosen - 1)); }
            if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); rows[chosen]?.run(); }
          }} />
      </div>
      <div id="finder" className="max-h-[52vh] overflow-y-auto p-2.5">
        {sections.filter((s) => s.rows.length).map((s) => (
          <div key={s.title}>
            <p className="px-3 pt-2 pb-1 text-[13px] text-faint">{s.title}</p>
            {s.rows.map((r) => {
              const on = rows[chosen]?.key === r.key;
              return (
                <button key={r.key} type="button" onClick={r.run} onMouseMove={() => { if (!on) setAt(rows.findIndex((x) => x.key === r.key)); }} ref={(n) => { if (on) n?.scrollIntoView({ block: "nearest" }); }}
                  className={`flex w-full items-center gap-3.5 rounded-[14px] px-3 py-2 text-left ${on ? "bg-brand-soft" : ""}`}>
                  {r.image}<span className="min-w-0 flex-1"><span className="block truncate font-bold">{r.title}</span>{r.note && <span className="block truncate text-[13px] text-soft">{r.note}</span>}</span>
                  {on && <CornerDownLeft size={17} className="text-brand-ink" aria-hidden />}
                </button>
              );
            })}
          </div>
        ))}
        {!rows.length && <p className="py-10 text-center text-soft">{action && term.length < 2 ? "Type a student's name." : term !== late || people.loading ? "Searching…" : "Nothing found."}</p>}
      </div>
      <p className="border-t border-line px-5 py-3 text-[13px] text-faint">You are asked to confirm before anything changes.</p>
    </dialog>
  );
}
