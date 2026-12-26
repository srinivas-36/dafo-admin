"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/providers";
import { SettingsCard } from "@/components/settings";
import { Badge, Button, Card, Empty, PageHead, Pager, Problem, Table } from "@/components/ui";
import { post, type Page } from "@/lib/api";
import { ago, size, when } from "@/lib/format";
import { useData } from "@/lib/use-data";

type Run = { id: number; kind: "database" | "media"; trigger: string; status: string; status_label: string; size: number; offsite: boolean; verified: string | null; restore_tested: string | null; removed: string | null; error: string; at: string };

export default function BackupsPage() {
  const { can, toast } = useSession();
  const [page, setPage] = useState(1);
  const [problem, setProblem] = useState("");
  const { data, error, loading, reload } = useData<Page<Run> & { configured: boolean; offsite_configured: boolean }>(`backups?page=${page}`, 5000);
  const busy = data?.results.some((r) => r.status === "queued" || r.status === "running");
  async function start() {
    setProblem("");
    try { await post("backups"); toast("Backup started"); reload(); } catch (e) { setProblem((e as Error).message); }
  }
  return (
    <>
      <PageHead title="Backups" note="Encrypted copies of the database and uploaded files. Each one is read back to check it works.">
        {can("backups.manage") && <Button look="main" busy={busy} disabled={!data?.configured} onClick={() => void start()}>Back up now</Button>}
      </PageHead>
      <div className="space-y-5">
        {problem && <Problem>{problem}</Problem>}
        {data && !data.configured && <p className="flex gap-3 rounded-xl bg-bad-soft px-4 py-3 font-medium text-bad"><TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden />Backups are off. A developer needs to add an encryption key to the server once. See ADMIN_SETUP.md.</p>}
        {data?.configured && !data.offsite_configured && <p className="flex gap-3 rounded-xl bg-warn-soft px-4 py-3 text-warn"><TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden /><span><b>Copies are only on this server.</b> If the server is lost, they are lost too. Add a storage bucket to keep a second copy.</span></p>}
        <Card title="History" flush>
          <Table rows={data?.results} error={error} loading={loading && !data} retry={reload} empty={<Empty title="No backups yet" />}
            columns={[
              { head: "What", cell: (r) => <><p className="font-semibold">{r.kind === "database" ? "Database" : "Uploaded files"}</p><p className="text-[13px] text-soft">{r.trigger === "schedule" ? "Automatic" : `By ${r.trigger}`}</p></> },
              { head: "When", cell: (r) => <span title={when(r.at)}>{ago(r.at)}</span> },
              { head: "Size", cell: (r) => size(r.size) },
              { head: "Checks", cell: (r) => <div className="flex flex-wrap gap-1.5">{r.verified && <Badge tone="good">Readable</Badge>}{r.offsite && <Badge tone="good">Off-site copy</Badge>}{r.restore_tested && <Badge tone="good">Restore tested</Badge>}{r.removed && <Badge>File removed (old)</Badge>}</div> },
              { head: "Status", cell: (r) => <><Badge tone={r.status === "done" ? "good" : r.status === "failed" ? "bad" : "warn"}>{r.status_label}</Badge>{r.error && <p className="mt-1 max-w-xs text-[13px] text-bad">{r.error}</p>}</> },
            ]} />
          {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
        </Card>
        <SettingsCard groups={["Backups", "Clean-up"]} title="Rules" />
        <Card title="Restoring"><p className="max-w-2xl text-soft">Restoring is done on the server by a developer, always into a new, separate database, so the live one cannot be overwritten by accident. The steps are in ADMIN_SETUP.md. Try it once a month.</p></Card>
      </div>
    </>
  );
}
