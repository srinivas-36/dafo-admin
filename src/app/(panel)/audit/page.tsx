"use client";

import { useState } from "react";
import { useSession } from "@/components/providers";
import { Badge, Button, Card, Dialog, Empty, PageHead, Pager, Problem, SearchBox, Select, Table } from "@/components/ui";
import { post, query, type Page } from "@/lib/api";
import { when } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

type Entry = { id: number; actor: string; action: string; target_type: string; label: string; before: unknown; after: unknown; reason: string; ip: string | null; at: string };
const AREAS: Record<string, string> = { session: "Sign-in", account: "Own account", team: "Team", role: "Roles", user: "Students", live: "Live", safety: "Safety", support: "Support", lookup: "Lists", settings: "Settings", content: "Content", page: "Website pages", media: "Pictures", email: "Email", push: "Push messages", reply_template: "Ready-made answers", tag: "Tags", growth: "Waitlist", backups: "Backups" };
const WORDS: Record<string, string> = {
  "session.start": "Signed in", "session.end": "Signed out", "session.failed": "Sign-in failed", "session.locked": "Locked after too many attempts",
  "account.password": "Changed own password", "account.recovery_codes": "Made new recovery codes", "account.sign_out_others": "Signed out other devices",
  "team.invite": "Invited", "team.joined": "Joined the team", "team.change": "Changed access for", "team.sign_out": "Signed out", "team.reset": "Reset sign-in for", "team.owner_command": "Owner link made on the server for",
  "role.create": "Created role", "role.change": "Changed role", "role.delete": "Deleted role",
  "user.reveal": "Viewed personal details of", "user.suspend": "Suspended", "user.restore": "Restored", "user.sign_out": "Signed out student", "user.anonymise": "Removed personal details of",
  "live.end_call": "Ended", "live.end_search": "Stopped", "safety.update": "Updated safety case", "safety.note": "Added a note to", "support.update": "Updated message", "support.note": "Added a note to",
  "lookup.create": "Added", "lookup.update": "Changed", "lookup.delete": "Deleted", "lookup.import": "Imported", "settings.change": "Changed setting",
  "content.draft": "Saved draft of", "content.publish": "Published", "content.restore": "Reused an older version of", "push.send": "Sent notification", "push.cancel": "Cancelled a notification",
  "user.create": "Added student", "user.update": "Edited student", "user.email": "Changed the email address of", "user.photo": "Changed the picture of", "user.note": "Added a note about", "user.note_delete": "Deleted a note about a student",
  "user.import": "Imported students", "user.export": "Downloaded students", "user.tag": "Tagged", "user.untag": "Removed a tag from", "tag.create": "Created tag", "tag.delete": "Deleted tag", "lookup.export": "Downloaded a list:",
  "moderation.add": "Added blocked words", "moderation.change": "Changed blocked word", "moderation.remove": "Removed blocked word",
  "safety.reply": "Emailed an answer to", "support.reply": "Emailed an answer to", "reply_template.save": "Saved ready-made answer", "reply_template.delete": "Deleted ready-made answer",
  "page.create": "Created", "page.draft": "Edited", "page.publish": "Published", "page.schedule": "Scheduled", "page.unschedule": "Cancelled the schedule of", "page.take_down": "Took down", "page.restore": "Reused an older version of", "page.copy": "Copied", "page.delete": "Deleted",
  "media.upload": "Added picture", "media.delete": "Deleted picture", "email.create": "Started email", "email.test": "Sent a test of", "email.send": "Sent email", "email.cancel": "Stopped email", "email.delete": "Deleted email draft",
  "growth.export": "Downloaded", "backups.start": "Started a backup",
};

function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") return <span className="text-faint">empty</span>;
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  if (typeof value === "object") return <span className="break-words whitespace-pre-wrap">{"name" in value ? String(value.name) : Array.isArray(value) && value.every((v) => typeof v !== "object") ? value.join(", ") : JSON.stringify(value, null, 1)}</span>;
  return <span className="break-words">{String(value)}</span>;
}

export default function AuditPage() {
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Entry | null>(null);
  const late = useDebounced(search.trim());
  const { data, error, loading, reload } = useData<Page<Entry>>(`audit${query({ search: late, area, page })}`);
  return (
    <>
      <PageHead title="Audit log" note="Every admin action, who did it and when. Entries cannot be edited or deleted here." />
      <Card flush>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <SearchBox placeholder="Search person or item" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
          <Select aria-label="Area" className="!w-44" value={area} onChange={(e) => { setArea(e.target.value); setPage(1); }}><option value="">All areas</option>{Object.entries(AREAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </div>
        <Table rows={data?.results} error={error} loading={loading} retry={reload} onOpen={setOpen} empty={<Empty title="Nothing found" />}
          columns={[
            { head: "What", cell: (e) => <span><span className="font-semibold">{WORDS[e.action] ?? e.action}</span> {e.label}</span> },
            { head: "Who", cell: (e) => e.actor || <span className="text-faint">Unknown</span> },
            { head: "Area", cell: (e) => <Badge tone={e.action === "session.locked" ? "bad" : e.action === "session.failed" ? "warn" : "plain"}>{AREAS[e.action.split(".")[0]] ?? "Other"}</Badge> },
            { head: "When", cell: (e) => <span className="whitespace-nowrap text-soft">{when(e.at)}</span> },
          ]} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      {open && <EntryPanel entry={open} close={() => setOpen(null)} changed={reload} />}
    </>
  );
}

function EntryPanel({ entry: e, close, changed }: { entry: Entry; close: () => void; changed: () => void }) {
  const { can, toast } = useSession();
  const [error, setError] = useState("");
  const before = (e.before ?? {}) as Record<string, unknown>;
  const after = (e.after ?? {}) as Record<string, unknown>;
  const object = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  const keys = object(e.before) || object(e.after) ? [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => k !== "updated_at" && JSON.stringify(before[k]) !== JSON.stringify(after[k])) : [];
  const undo = e.action === "settings.change" || (e.action === "lookup.update" && can("lookup.edit"));
  return (
    <Dialog side title={WORDS[e.action] ?? e.action} onClose={close}>
      <div className="space-y-5">
        <dl className="grid grid-cols-[90px_1fr] gap-y-2"><dt className="text-faint">Item</dt><dd>{e.label || "None"}</dd><dt className="text-faint">Who</dt><dd>{e.actor || "Unknown"}</dd><dt className="text-faint">When</dt><dd>{when(e.at)}</dd><dt className="text-faint">Address</dt><dd>{e.ip ?? "Unknown"}</dd>{e.reason && <><dt className="text-faint">Reason</dt><dd>{e.reason}</dd></>}</dl>
        {keys.length > 0 && <table className="w-full text-left text-[13px]"><thead><tr className="text-faint"><th className="py-2 pr-3 font-semibold">Field</th><th className="py-2 pr-3 font-semibold">Before</th><th className="py-2 font-semibold">After</th></tr></thead><tbody>{keys.map((k) => <tr key={k} className="border-t border-line align-top"><th className="py-2 pr-3 font-semibold">{k.replace(/_/g, " ")}</th><td className="py-2 pr-3"><Value value={before[k]} /></td><td className="py-2"><Value value={after[k]} /></td></tr>)}</tbody></table>}
        {!keys.length && (Array.isArray(e.after) || Array.isArray(e.before)) && <div className="space-y-3 text-[13px]"><p className="font-semibold">Before</p><Value value={e.before} /><p className="font-semibold">After</p><Value value={e.after} /></div>}
        {error && <Problem>{error}</Problem>}
        {undo && <Button onClick={async () => { try { await post(`audit/${e.id}/undo`); toast("Change undone"); changed(); close(); } catch (x) { setError((x as Error).message); } }}>Undo this change</Button>}
      </div>
    </Dialog>
  );
}
