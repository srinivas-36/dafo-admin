import { Suspense } from "react";
import { Inbox } from "@/components/inbox";

export default function SafetyPage() {
  return <Suspense><Inbox queue="safety" title="Safety" note="Reports and calls that felt unsafe, in one place." /></Suspense>;
}
