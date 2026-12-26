"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/providers";
import { ActionDialog, Avatar, Badge, Button, Card, Empty, Loading, PageHead, PersonLink } from "@/components/ui";
import { api, post, type Person } from "@/lib/api";
import { ago, duration, number } from "@/lib/format";
import { useNow } from "@/lib/use-data";

type Search = { id: number; student: Person; since: string; alerted: number; eligible: number; round: number; topics: string[]; slow: boolean };
type Call = { id: number; people: Person[]; topics?: string[]; state: "connecting" | "talking" | "unstable"; since: string };
type Recent = { id: number; people: Person[]; ended: string; reason: string; failed: boolean; seconds: number };
type Live = { at: string; searching: number; calls_open: number; matched_hour: number; dropped_hour: number; searches: Search[]; calls: Call[]; recent: Recent[] };

function useLive() {
  const [data, setData] = useState<Live | null>(null);
  const [link, setLink] = useState<"live" | "slow" | "off">("off");
  useEffect(() => {
    let on = true;
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout>;
    let last = 0;
    const connect = () => {
      socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/live`);
      socket.onmessage = (e) => { last = Date.now(); setLink("live"); setData(JSON.parse(e.data)); };
      socket.onclose = () => { if (on) retry = setTimeout(connect, 5000); };
    };
    // When the live connection is not delivering, ask every few seconds instead.
    const poll = () => {
      if (Date.now() - last < 6000) return;
      api<Live>("live", { background: true }).then(
        (d) => { if (on) { setData(d); setLink("slow"); } }, () => { if (on) setLink("off"); });
    };
    connect();
    poll();
    const timer = setInterval(poll, 5000);
    return () => { on = false; clearInterval(timer); clearTimeout(retry); socket?.close(); };
  }, []);
  return { data, link };
}

const People = ({ people }: { people: Person[] }) => <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><PersonLink person={people[0]} /><span className="text-faint">with</span><PersonLink person={people[1]} /></div>;

export default function LivePage() {
  const { can, toast } = useSession();
  const { data, link } = useLive();
  const now = useNow();
  const [ending, setEnding] = useState<{ kind: "calls" | "searches"; id: number } | null>(null);
  const since = (t: string) => duration((now - new Date(t).getTime()) / 1000);
  return (
    <>
      <PageHead title="Live" note="Everyone searching and talking right now. Calls are private: nobody can listen from here.">
        {can("users.view") && <Link href="/calls" className="inline-flex min-h-10 items-center rounded-xl border border-line px-4 text-sm font-bold hover:bg-sunken">All calls</Link>}
        <Badge tone={link === "live" ? "good" : link === "slow" ? "warn" : "bad"}>{link === "live" ? "Updating live" : link === "slow" ? "Updating every 5 seconds" : "Not connected"}</Badge>
      </PageHead>
      {!data ? <Card><Loading /></Card> : (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-6 rounded-[18px] border border-line bg-card p-6 lg:grid-cols-4">
            {[["Calls now", data.calls_open], ["Searching now", data.searching], ["Matched in the last hour", data.matched_hour], ["Dropped in the last hour", data.dropped_hour]].map(([label, value]) => (
              <div key={label}><dt className="font-semibold text-soft">{label}</dt><dd className="text-[34px] leading-tight font-extrabold tracking-tight tabular-nums">{number(value as number)}</dd></div>
            ))}
          </dl>
          <Card title="Talking now" flush>
            {data.calls.length ? <ul className="grid gap-4 px-6 pb-6 sm:grid-cols-2 xl:grid-cols-3">{data.calls.map((c) => (
              <li key={c.id} className="rounded-[18px] border border-line p-5 text-center">
                <div className="flex justify-center -space-x-3">{c.people.map((p, i) => p && <span key={`${p.id}${i}`} className="rounded-full border-[3px] border-card"><Avatar name={p.username} photo={p.photo} size={58} /></span>)}</div>
                <p className="mt-3 font-semibold break-words">{c.people.map((p, i) => p && <span key={`${p.id}${i}`}>{i > 0 && " and "}<Link href={`/users/${p.id}`} className="hover:underline">{p.username}</Link></span>)}</p>
                <p className="mt-0.5 text-[13px] text-soft">{c.people[0]?.username} started it{c.topics && c.topics.length > 0 && <>, chose {c.topics.join(", ")}</>}</p>
                <p className="my-1 text-[28px] leading-tight font-extrabold tracking-tight tabular-nums">{since(c.since)}</p>
                <Badge tone={c.state === "talking" ? "good" : c.state === "unstable" ? "bad" : "warn"}>{c.state === "talking" ? "Talking" : c.state === "unstable" ? "Connection trouble" : "Connecting"}</Badge>
                {can("live.act") && <Button className="mt-4 w-full" onClick={() => setEnding({ kind: "calls", id: c.id })}>End call</Button>}
              </li>
            ))}</ul> : <Empty title="No calls right now">New calls appear here by themselves.</Empty>}
          </Card>
          <Card title="Looking for someone" flush>
            {data.searches.length ? <ul>{data.searches.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-6 py-4">
                <div className="min-w-0 flex-1 basis-44"><PersonLink person={s.student} size={40} />{s.topics.length > 0 && <p className="mt-1 text-[13px] text-soft">{s.topics.join(", ")}</p>}</div>
                <div className="basis-56"><div className="h-2 rounded-full bg-sunken"><div className="h-2 rounded-full bg-brand transition-[width]" style={{ width: `${s.eligible ? Math.min(100, (s.alerted / s.eligible) * 100) : 0}%` }} /></div><p className="mt-1.5 text-[13px] text-soft">{s.alerted} of {s.eligible} possible matches alerted</p></div>
                {s.slow && <Badge tone="warn">Waiting long</Badge>}
                <span className="w-24 text-right text-lg whitespace-nowrap font-extrabold tabular-nums">{since(s.since)}</span>
                {can("live.act") && <Button onClick={() => setEnding({ kind: "searches", id: s.id })}>Stop</Button>}
              </li>
            ))}</ul> : <Empty title="Nobody is searching">New searches appear here by themselves.</Empty>}
          </Card>
          <Card title="Just finished" note="Calls that ended in the last hour" flush>
            {data.recent.length ? <ul>{data.recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-3">
                <div className="min-w-0 flex-1"><People people={r.people} /></div>
                <Badge tone={r.failed ? "bad" : "plain"}>{r.reason}</Badge><span className="tabular-nums">{duration(r.seconds)}</span><span className="w-24 text-right text-soft">{ago(r.ended)}</span>
              </li>
            ))}</ul> : <Empty title="No calls ended in the last hour" />}
          </Card>
        </div>
      )}
      {ending && (
        <ActionDialog danger title={ending.kind === "calls" ? "End this call?" : "Stop this search?"} button={ending.kind === "calls" ? "End call" : "Stop search"}
          explain={ending.kind === "calls" ? "Both students are disconnected straight away." : "The student is told their search stopped and can start again."}
          onClose={() => setEnding(null)} run={async (reason) => { await post(`live/${ending.kind}/${ending.id}/end`, { reason }); toast("Done"); }} />
      )}
    </>
  );
}
