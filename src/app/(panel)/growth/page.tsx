"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/providers";
import { ActionDialog, Button, Card, Empty, PageHead, Pager, SearchBox, Table, Tabs } from "@/components/ui";
import { api, query, type Page } from "@/lib/api";
import { ago } from "@/lib/format";
import { useData, useDebounced } from "@/lib/use-data";

type Row = { id: number; name: string; email: string; detail: string; at: string };

export default function GrowthPage() {
  const { can, toast } = useSession();
  const [list, setList] = useState<"waitlist" | "interest">("waitlist");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const late = useDebounced(search.trim());
  const { data, error, loading, reload } = useData<Page<Row>>(`growth/${list}${query({ search: late, page })}`);
  async function download(reason: string) {
    const response = await api<Response>(`growth/${list}`, { method: "POST", body: { reason, search: late }, raw: true });
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `dafotalk-${list}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast("Downloaded");
  }
  return (
    <>
      <PageHead title="Waitlist" note="People who signed up on the website.">
        {can("growth.export") && <Button disabled={!data?.count} onClick={() => setExporting(true)}><Download size={16} /> Download CSV</Button>}
      </PageHead>
      <Card flush>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <Tabs value={list} onChange={(v) => { setList(v); setPage(1); }} items={[{ value: "waitlist", label: "Waitlist" }, { value: "interest", label: "Interest list" }]} />
          <SearchBox placeholder="Search name or email" value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
        </div>
        <Table rows={data?.results} error={error} loading={loading} retry={reload} empty={<Empty title="No sign-ups found" />}
          columns={[
            ...(list === "waitlist" ? [{ head: "Name", cell: (r: Row) => <span className="font-semibold">{r.name}</span> }] : []),
            { head: "Email", cell: (r) => r.email },
            { head: list === "waitlist" ? "On their mind" : "They are", cell: (r) => <p className="max-w-md text-soft">{r.detail || "Nothing written"}</p> },
            { head: "Signed up", cell: (r) => <span className="whitespace-nowrap text-soft">{ago(r.at)}</span> },
          ]} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      {exporting && <ActionDialog title="Download this list?" button="Download" explain={`${data?.count} people. The file holds personal emails, so keep it safe and delete it after use.`} onClose={() => setExporting(false)} run={download} />}
    </>
  );
}
