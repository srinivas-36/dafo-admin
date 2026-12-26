import { Suspense } from "react";
import { Inbox } from "@/components/inbox";

export default function SupportPage() {
  return <Suspense><Inbox queue="support" title="Support" note="Messages from the app and the website." /></Suspense>;
}
