"use client";

import { Activity, LogOut, Moon, Search, ShieldCheck, SlidersHorizontal, Sun, SunMedium, Users, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Finder } from "@/components/finder";
import { useSession } from "@/components/providers";
import { Avatar, tab } from "@/components/ui";
import { useData } from "@/lib/use-data";

export type Item = { href: string; label: string; needs: string; also?: string };
export const NAV: { group: string; icon: LucideIcon; items: Item[] }[] = [
  { group: "Today", icon: SunMedium, items: [
    { href: "/today", label: "Your day", needs: "" },
    { href: "/analytics", label: "Analytics", needs: "analytics.view" },
  ] },
  { group: "Live", icon: Activity, items: [
    { href: "/live", label: "Right now", needs: "live.view" },
    { href: "/calls", label: "All calls", needs: "users.view" },
  ] },
  { group: "People", icon: Users, items: [
    { href: "/users", label: "Students", needs: "users.view" },
    { href: "/safety", label: "Safety", needs: "safety.view" },
    { href: "/support", label: "Support", needs: "support.view" },
    { href: "/growth", label: "Waitlist", needs: "growth.view" },
  ] },
  { group: "Product", icon: SlidersHorizontal, items: [
    { href: "/matching", label: "Matching", needs: "matching.view" },
    { href: "/content", label: "Content", needs: "content.view" },
    { href: "/lookup", label: "Lists", needs: "lookup.view" },
    { href: "/blocked-words", label: "Blocked words", needs: "safety.view" },
    { href: "/messages", label: "Messages", needs: "push.view", also: "email.view" },
  ] },
  { group: "Control", icon: ShieldCheck, items: [
    { href: "/team", label: "Team", needs: "team.manage" },
    { href: "/audit", label: "Audit log", needs: "audit.view" },
    { href: "/backups", label: "Backups", needs: "backups.view" },
  ] },
];
export const allowed = (item: Item, can: (code: string) => boolean) => !item.needs || can(item.needs) || (!!item.also && can(item.also));

type Queue = { waiting: number; newest: number };
export type Counts = { safety?: Queue; support?: Queue };
const CountsContext = createContext<{ counts: Counts; refresh: () => void }>({ counts: {}, refresh: () => undefined });
export const useCounts = () => useContext(CountsContext);

export function flipTheme() {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("panel-theme", next);
}

function Dot({ n }: { n: number }) {
  return n > 0 ? <span className="ml-auto rounded-full bg-[#ff6f61] px-2 text-xs leading-5 font-extrabold text-[#2b0705]">{n > 99 ? "99+" : n}<span className="sr-only"> waiting</span></span> : null;
}

export function Shell({ children }: { children: ReactNode }) {
  const { member, can, leave, toast } = useSession();
  const path = usePathname();
  const router = useRouter();
  const [finding, setFinding] = useState(false);
  const { data: counts, reload } = useData<Counts>("counts", 30_000);
  const seen = useRef<number | null>(null);

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => allowed(i, can)) })).filter((g) => g.items.length);
  const every = NAV.flatMap((g) => g.items);
  const here = every.find((i) => path === i.href || path.startsWith(`${i.href}/`));
  const active = groups.find((g) => g.items.some((i) => i.href === here?.href));
  const waiting: Record<string, number> = { "/safety": counts?.safety?.waiting ?? 0, "/support": counts?.support?.waiting ?? 0 };
  const total = waiting["/safety"] + waiting["/support"];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setFinding(true); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // A new safety case is announced wherever the admin is.
  const newest = counts?.safety?.newest;
  useEffect(() => {
    if (newest === undefined) return;
    if (seen.current !== null && newest > seen.current) toast("A new safety case just arrived");
    seen.current = newest;
  }, [newest, toast]);

  // The number of waiting cases stays visible in the browser tab.
  useEffect(() => {
    const mark = () => {
      const title = tab.title || document.title.replace(/^\(\d+\) /, "");
      const next = total ? `(${total}) ${title}` : title;
      if (document.title !== next) document.title = next;
    };
    mark();
    const watch = new MutationObserver(mark);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [total, path]);

  return (
    <CountsContext.Provider value={{ counts: counts ?? {}, refresh: reload }}>
      <div className="print-full lg:pl-[216px]">
        <aside className="fixed inset-y-0 left-0 hidden w-[216px] flex-col bg-rail px-3.5 pt-6 pb-4 text-[#b8afcf] lg:flex">
          <Link href="/today" className="flex items-center gap-2.5 px-2 pb-6 text-[17px] font-extrabold tracking-tight text-white">
            <Image loading="eager" src="/logo.png" alt="" width={30} height={30} /> DafoTalk
          </Link>
          <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
            {groups.map((g) => {
              const on = g.group === active?.group;
              const badge = g.group === "People" ? total : 0;
              return (
                <div key={g.group}>
                  <Link href={g.items[0].href} aria-current={on && g.items.length === 1 ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition ${on ? "bg-[#33245a] text-white" : "hover:bg-white/5 hover:text-white"}`}>
                    <g.icon size={21} strokeWidth={1.9} aria-hidden />{g.group}{!on && <Dot n={badge} />}
                  </Link>
                  {on && g.items.length > 1 && (
                    <div className="mt-1 mb-2 space-y-0.5 pl-[33px]">
                      {g.items.map((i) => (
                        <Link key={i.href} href={i.href} aria-current={here?.href === i.href ? "page" : undefined}
                          className={`flex items-center rounded-lg px-3 py-1.5 text-[13.5px] font-medium transition ${here?.href === i.href ? "font-bold text-white" : "hover:text-white"}`}>
                          {i.label}<Dot n={waiting[i.href] ?? 0} />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="flex items-center gap-1 pt-3">
            <Link href="/account" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-white hover:bg-white/5">
              <Avatar name={member?.name ?? "?"} size={36} />
              <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold">{member?.name}</span><span className="block truncate text-xs text-[#a79dc0]">{member?.role}</span></span>
            </Link>
            <button type="button" onClick={() => void leave()} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 hover:bg-white/5 hover:text-white"><LogOut size={18} /></button>
          </div>
        </aside>

        <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1320px] items-center gap-2 px-4 pt-4 pb-2 sm:px-9">
            <Link href="/today" aria-label="DafoTalk" className="shrink-0 lg:hidden"><Image loading="eager" src="/logo.png" alt="" width={32} height={32} /></Link>
            <button type="button" onClick={() => setFinding(true)} className="ml-auto flex w-full min-w-0 max-w-[330px] items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 py-2.5 text-left text-faint hover:border-faint">
              <Search size={17} aria-hidden /><span className="flex-1 truncate">Find anyone or do anything</span><kbd className="hidden rounded-md bg-sunken px-1.5 font-sans text-xs font-semibold sm:block">Ctrl K</kbd>
            </button>
            <button type="button" onClick={flipTheme} aria-label="Switch light or dark" title="Switch light or dark" className="shrink-0 rounded-xl p-2.5 text-soft hover:bg-sunken"><Moon size={19} className="dark:hidden" /><Sun size={19} className="hidden dark:block" /></button>
            <Link href="/account" aria-label="Your account" className="shrink-0 lg:hidden"><Avatar name={member?.name ?? "?"} size={34} /></Link>
          </div>
          {active && active.items.length > 1 && (
            <nav aria-label={active.group} className="flex gap-1.5 overflow-x-auto border-b border-line px-4 pb-2.5 lg:hidden">
              {active.items.map((i) => <Link key={i.href} href={i.href} aria-current={here?.href === i.href ? "page" : undefined} className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13.5px] font-bold whitespace-nowrap ${here?.href === i.href ? "bg-brand-soft text-brand-ink" : "text-soft"}`}>{i.label}<Dot n={waiting[i.href] ?? 0} /></Link>)}
            </nav>
          )}
        </header>
        <main key={path} className="rise mx-auto max-w-[1320px] px-4 pt-3 pb-28 sm:px-9 lg:pb-12">
          {here && !allowed(here, can) ? <p className="py-24 text-center text-soft">Your role does not include this page. Ask an Owner if you need it.</p> : children}
        </main>
        <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-card pt-2 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">
          {groups.map((g) => {
            const on = g.group === active?.group;
            return <Link key={g.group} href={g.items[0].href} aria-current={on ? "true" : undefined} className={`relative flex min-w-14 flex-col items-center gap-0.5 text-[11.5px] font-bold ${on ? "text-brand-ink" : "text-faint"}`}><g.icon size={23} strokeWidth={1.9} aria-hidden />{g.group}{g.group === "People" && total > 0 && <span className="absolute top-0 right-2.5 size-2.5 rounded-full border-2 border-card bg-[#e5484d]" />}</Link>;
          })}
        </nav>
      </div>
      {finding && <Finder close={() => setFinding(false)} go={(href) => { setFinding(false); router.push(href); }} />}
    </CountsContext.Provider>
  );
}
