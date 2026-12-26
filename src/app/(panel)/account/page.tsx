"use client";

import { useState } from "react";
import { useSession } from "@/components/providers";
import { RecoveryCodes } from "@/components/sign-in";
import { Badge, Button, Card, Dialog, Field, Input, PageHead, Problem, Table } from "@/components/ui";
import { post, remove } from "@/lib/api";
import { ago } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Row = { id: number; ip: string | null; device: string; started: string; last_seen: string; current: boolean };
const device = (ua: string) => {
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const system = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "unknown device";
  return `${browser} on ${system}`;
};

export default function AccountPage() {
  const { member, toast } = useSession();
  const { data, error, reload } = useData<{ sessions: Row[] }>("account");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  async function run(job: () => Promise<void>) {
    setProblem("");
    try { await job(); reload(); } catch (e) { setProblem((e as Error).message); }
  }
  return (
    <>
      <PageHead title="Your account" note={`${member?.email}, ${member?.role}`} />
      <div className="space-y-5">
        {problem && <Problem>{problem}</Problem>}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Change password" note="Your other devices are signed out.">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run(async () => { await post("account", { password }); setPassword(""); toast("Password changed"); }); }}>
              <Field label="New password" help="At least 12 characters.">{(id) => <Input id={id} type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
              <Button type="submit" look="main">Change password</Button>
            </form>
          </Card>
          <Card title="Recovery codes" note="For when you do not have your phone.">
            <p className="mb-4">You have <b>{member?.recovery_codes_left}</b> left. Making new ones turns off the old ones.</p>
            <Button onClick={() => void run(async () => setCodes((await post<{ recovery_codes: string[] }>("account", { action: "recovery_codes" })).recovery_codes))}>Make new codes</Button>
          </Card>
        </div>
        <Card title="Where you are signed in" flush action={data && data.sessions.length > 1 && <Button onClick={() => void run(async () => { await remove("account"); toast("Other devices signed out"); })}>Sign out the others</Button>}>
          <Table rows={data?.sessions} error={error} empty={null} columns={[
            { head: "Device", cell: (s) => <span className="flex flex-wrap items-center gap-2 font-semibold">{device(s.device)}{s.current && <Badge tone="good">This device</Badge>}</span> },
            { head: "Address", cell: (s) => s.ip ?? "Unknown" }, { head: "Signed in", cell: (s) => ago(s.started) }, { head: "Last active", cell: (s) => ago(s.last_seen) },
          ]} />
        </Card>
      </div>
      {codes && <Dialog title="Save your new codes" onClose={() => setCodes(null)}><RecoveryCodes codes={codes} done={() => setCodes(null)} /></Dialog>}
    </>
  );
}
