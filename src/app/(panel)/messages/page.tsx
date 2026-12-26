"use client";

import { Bell, Mail, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useSession } from "@/components/providers";
import { PushMessages } from "@/components/push";
import { ActionDialog, Badge, Button, Card, Empty, Field, Hint, Input, PageHead, Pager, Table, Tabs } from "@/components/ui";
import { post, type Page } from "@/lib/api";
import { CAMPAIGN, type Campaign, whoGets } from "@/lib/campaigns";
import { ago, count, number, when } from "@/lib/format";
import { useData } from "@/lib/use-data";

function Messages() {
  const params = useSearchParams();
  const router = useRouter();
  const { can } = useSession();
  const tabs = [...(can("push.view") ? [{ value: "push", label: "Push messages" }] : []), ...(can("email.view") ? [{ value: "email", label: "Email" }] : [])];
  const tab = tabs.find((t) => t.value === params.get("tab"))?.value ?? tabs[0]?.value;
  const writing = params.get("new") === "1";
  const go = (next: string, add = false) => router.replace(`/messages?tab=${next}${add ? "&new=1" : ""}`, { scroll: false });
  return (
    <>
      <PageHead title="Messages" note={tab === "email" ? "Write once and send to exactly the right people." : "Short messages that show on students' devices."}>
        {tab === "push" && can("push.send") && <Button look="main" onClick={() => go("push", true)}><Bell size={17} aria-hidden /> New push message</Button>}
        {tab === "email" && can("email.edit") && <Button look="main" onClick={() => go("email", true)}><Plus size={17} aria-hidden /> New email</Button>}
      </PageHead>
      {tabs.length > 1 && <div className="mb-5"><Tabs value={tab} onChange={(t) => go(t)} items={tabs} /></div>}
      {tab === "push" ? <PushMessages writing={writing} setWriting={(on) => go("push", on)} /> : tab === "email" ? <Emails writing={writing && can("email.edit")} close={() => go("email")} /> : null}
    </>
  );
}

function Emails({ writing, close }: { writing: boolean; close: () => void }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [subject, setSubject] = useState("");
  const { data, error, loading, reload } = useData<Page<Campaign> & { ready: boolean; opted_out: number }>(`campaigns?page=${page}`, 15_000);
  return (
    <>
      {data && !data.ready && <div className="mb-5"><Hint icon={Mail} tone="warn">Email is not set up on this server, so nothing is really delivered. You can still write and test.</Hint></div>}
      <Card flush>
        <Table rows={data?.results} error={error} loading={loading && !data} retry={reload} onOpen={(c) => router.push(`/messages/${c.id}`)} empty={<Empty title="No emails yet">Send news to students, or to everyone on the waitlist.</Empty>}
          columns={[
            { head: "Subject", cell: (c) => <div className="min-w-48"><p className="font-bold">{c.subject}</p><p className="text-[13px] text-soft">By {c.by}</p></div> },
            { head: "To", cell: (c) => whoGets(c.audience) },
            { head: "Delivered", cell: (c) => { const total = Object.values(c.counts).reduce((a, b) => a + b, 0); return total ? <span className="tabular-nums">{number(c.counts.sent)} of {number(total)}{c.counts.failed > 0 && <span className="text-bad">, {number(c.counts.failed)} failed</span>}</span> : <span className="text-faint">Not sent</span>; } },
            { head: "When", cell: (c) => <span className="whitespace-nowrap text-soft">{c.status === "scheduled" ? when(c.scheduled_at) : ago(c.finished_at ?? c.started_at ?? c.at)}</span> },
            { head: "Status", cell: (c) => <Badge tone={CAMPAIGN[c.status][1]}>{CAMPAIGN[c.status][0]}</Badge> },
          ]} />
        {data && <Pager page={data.page} count={data.count} per={data.per_page} onPage={setPage} />}
      </Card>
      {!!data?.opted_out && <p className="mt-4 text-[13px] text-faint">{count(data.opted_out, "person", "people")} unsubscribed. They are always left out.</p>}
      {writing && <ActionDialog reason={false} title="New email" button="Start writing" explain="Nothing is sent until you check it and press send." onClose={close} extra={<Field label="Subject">{(id) => <Input id={id} required autoFocus maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>}
        run={async () => { const made = await post<Campaign>("campaigns", { subject }); setTimeout(() => router.push(`/messages/${made.id}`)); }} />}
    </>
  );
}

export default function MessagesPage() {
  return <Suspense><Messages /></Suspense>;
}
