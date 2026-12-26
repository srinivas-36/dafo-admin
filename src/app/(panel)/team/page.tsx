"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/providers";
import { SettingsCard } from "@/components/settings";
import { ActionDialog, Badge, Button, Card, Dialog, Field, Input, Loading, PageHead, Problem, Select, Table } from "@/components/ui";
import { patch, post, remove } from "@/lib/api";
import { ago } from "@/lib/format";
import { useData } from "@/lib/use-data";

type TeamMember = { id: number; name: string; email: string; role: number; role_name: string; is_owner: boolean; is_active: boolean; authenticator: boolean; invited: boolean; old_full_access: boolean; last_seen: string | null };
type Role = { id: number; name: string; description: string; is_owner: boolean; permissions: string[]; members: number };
type Permission = { code: string; group: string; label: string; sensitive: boolean };
type Team = { members: TeamMember[]; roles: Role[]; permissions: Permission[] };

export default function TeamPage() {
  const { data, error, reload } = useData<Team>("team");
  const [inviting, setInviting] = useState(false);
  const [member, setMember] = useState<TeamMember | null>(null);
  const [role, setRole] = useState<Role | "new" | null>(null);
  const [link, setLink] = useState("");
  const invited = (token: string) => setLink(`${location.origin}/invite#${token}`);
  if (error) return <Problem retry={reload}>{error}</Problem>;
  return (
    <>
      <PageHead title="Team and roles" note="Who can use this panel, and what each person can do.">
        <Button look="main" onClick={() => setInviting(true)}><Plus size={16} /> Invite someone</Button>
      </PageHead>
      {!data ? <Card><Loading /></Card> : (
        <div className="space-y-5">
          <Card title="People" flush>
            <Table rows={data.members} empty={null} onOpen={setMember} columns={[
              { head: "Name", cell: (m) => <><p className="font-semibold">{m.name}</p><p className="text-[13px] text-soft">{m.email}</p></> },
              { head: "Role", cell: (m) => <Badge tone={m.is_owner ? "brand" : "plain"}>{m.role_name}</Badge> },
              { head: "Last active", cell: (m) => <span className="text-soft">{ago(m.last_seen)}</span> },
              { head: "Status", cell: (m) => <div className="flex flex-wrap gap-1.5">{!m.is_active ? <Badge tone="bad">Access off</Badge> : m.invited ? <Badge tone="warn">Invite sent</Badge> : m.authenticator ? <Badge tone="good">Active</Badge> : <Badge tone="warn">Setup not finished</Badge>}{m.old_full_access && <Badge tone="warn">Old staff access</Badge>}</div> },
            ]} />
          </Card>
          <Card title="Roles" note="A role is a set of permissions. The server checks them on every request." action={<Button onClick={() => setRole("new")}><Plus size={16} /> New role</Button>}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.roles.map((r) => <button key={r.id} type="button" onClick={() => setRole(r)} className="rounded-xl border border-line p-4 text-left transition hover:border-brand/50"><span className="flex justify-between gap-2 font-bold">{r.name}<span className="text-[13px] font-medium text-faint">{r.members} {r.members === 1 ? "person" : "people"}</span></span><span className="text-[13px] text-soft">{r.description}</span></button>)}
            </div>
          </Card>
          <SettingsCard groups={["Login codes"]} title="Student login codes" note="Limits for the codes emailed to students." />
        </div>
      )}
      {data && inviting && <Invite roles={data.roles} close={() => setInviting(false)} done={(t) => { setInviting(false); invited(t); reload(); }} />}
      {data && member && <MemberPanel member={member} roles={data.roles} close={() => setMember(null)} changed={reload} invited={invited} />}
      {data && role && <RolePanel role={role === "new" ? null : role} permissions={data.permissions} close={() => setRole(null)} changed={reload} />}
      {link && <Dialog title="Send this link to them" onClose={() => setLink("")}><p className="mb-3 text-soft">It works once, for 3 days, and is not shown again. Send it privately.</p><code className="block rounded-xl bg-sunken p-3 text-xs break-all">{link}</code><Button look="main" className="mt-4 w-full" onClick={() => void navigator.clipboard.writeText(link)}>Copy link</Button></Dialog>}
    </>
  );
}

function Invite({ roles, close, done }: { roles: Role[]; close: () => void; done: (token: string) => void }) {
  const [form, setForm] = useState({ name: "", email: "", role: String(roles.find((r) => !r.is_owner)?.id ?? "") });
  return (
    <ActionDialog title="Invite someone" button="Create invite" reason={false} onClose={close} explain="They choose a password and set up an authenticator app before they can enter."
      run={async () => done((await post<{ invite: string }>("team", { ...form, role: Number(form.role) })).invite)}
      extra={<>
        <Field label="Name">{(id) => <Input id={id} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
        <Field label="Work email">{(id) => <Input id={id} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</Field>
        <Field label="Role" help={roles.find((r) => String(r.id) === form.role)?.description}>{(id) => <Select id={id} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}</Field>
      </>} />
  );
}

function MemberPanel({ member: m, roles, close, changed, invited }: { member: TeamMember; roles: Role[]; close: () => void; changed: () => void; invited: (t: string) => void }) {
  const { member: me, toast } = useSession();
  const [role, setRole] = useState(String(m.role));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const self = me?.id === m.id;
  async function run(job: () => Promise<{ invite?: string } | unknown>) {
    setBusy(true);
    setError("");
    try { const result = await job() as { invite?: string }; toast("Done"); changed(); close(); if (result?.invite) invited(result.invite); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const path = `team/${m.id}`;
  return (
    <Dialog side title={m.name} onClose={close}>
      <div className="space-y-6">
        <p className="text-soft">{m.email}</p>
        <Field label="Role" help={roles.find((r) => String(r.id) === role)?.description}>{(id) => <div className="flex gap-2"><Select id={id} value={role} onChange={(e) => setRole(e.target.value)}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select><Button look="main" busy={busy} disabled={role === String(m.role)} onClick={() => void run(() => patch(path, { role: Number(role) }))}>Save</Button></div>}</Field>
        {error && <Problem>{error}</Problem>}
        {m.old_full_access && <div className="rounded-xl bg-warn-soft p-4 text-warn"><p className="font-bold">Old staff access is still on</p><p className="mb-3">This account can also change lookup data through the old staff login, which has no second step.</p><Button disabled={busy} onClick={() => void run(() => patch(path, { old_full_access: false }))}>Remove old access</Button></div>}
        {!self && <div className="space-y-3 border-t border-line pt-5">
          <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">Sign out everywhere</p><p className="text-[13px] text-soft">They need to sign in again.</p></div><Button disabled={busy} onClick={() => void run(() => post(path, { action: "sign_out" }))}>Sign out</Button></div>
          <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">New invite link</p><p className="text-[13px] text-soft">For a lost phone or forgotten password. The old ones stop working.</p></div><Button disabled={busy} onClick={() => void run(() => post(path, { action: "reset" }))}>Create link</Button></div>
          <div className="flex items-center justify-between gap-3"><div><p className="font-semibold">{m.is_active ? "Turn off access" : "Turn on access"}</p><p className="text-[13px] text-soft">{m.is_active ? "They are signed out now and cannot return." : "They can sign in again."}</p></div><Button look={m.is_active ? "danger" : "plain"} disabled={busy} onClick={() => void run(() => patch(path, { is_active: !m.is_active }))}>{m.is_active ? "Turn off" : "Turn on"}</Button></div>
        </div>}
      </div>
    </Dialog>
  );
}

function RolePanel({ role, permissions, close, changed }: { role: Role | null; permissions: Permission[]; close: () => void; changed: () => void }) {
  const { toast } = useSession();
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [picked, setPicked] = useState(new Set(role?.permissions ?? []));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    try { await job(); toast("Saved"); changed(); close(); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const body = { name, description, permissions: [...picked] };
  if (role?.is_owner) return <Dialog side title="Owner" onClose={close}><p>Owners can do everything, including managing this team. This role cannot be changed.</p></Dialog>;
  return (
    <Dialog side title={role ? `Role: ${role.name}` : "New role"} onClose={close}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run(() => role ? patch(`roles/${role.id}`, body) : post("roles", body)); }}>
        <Field label="Name">{(id) => <Input id={id} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="What this role is for">{(id) => <Input id={id} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        {[...new Set(permissions.map((p) => p.group))].map((g) => (
          <fieldset key={g}><legend className="mb-1 font-bold">{g}</legend>
            {permissions.filter((p) => p.group === g).map((p) => <label key={p.code} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-sunken"><input type="checkbox" className="size-4 accent-brand" checked={picked.has(p.code)} onChange={(e) => { const next = new Set(picked); if (e.target.checked) next.add(p.code); else next.delete(p.code); setPicked(next); }} /><span className="flex-1">{p.label}</span>{p.sensitive && <Badge tone="warn">Sensitive</Badge>}</label>)}
          </fieldset>
        ))}
        {error && <Problem>{error}</Problem>}
        <div className="flex justify-between gap-2">{role && !role.members ? <Button look="danger" disabled={busy} onClick={() => void run(() => remove(`roles/${role.id}`))}>Delete role</Button> : <span />}<Button type="submit" look="main" busy={busy}>Save role</Button></div>
      </form>
    </Dialog>
  );
}
