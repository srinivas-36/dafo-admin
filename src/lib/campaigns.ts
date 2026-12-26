import type { Tone } from "@/components/ui";

export type Audience = { kind: "students" | "waitlist" | "interest"; filters?: Record<string, string> };
export type CampaignStatus = "draft" | "scheduled" | "sending" | "done" | "cancelled";
export type Campaign = {
  id: number; subject: string; preheader: string; html: string; audience: Audience; status: CampaignStatus; scheduled_at: string | null; started_at: string | null; finished_at: string | null;
  error: string; by: string; at: string; counts: Record<"waiting" | "sending" | "sent" | "failed" | "skipped", number>; ready?: boolean;
};
export const CAMPAIGN: Record<CampaignStatus, [string, Tone]> = { draft: ["Draft", "plain"], scheduled: ["Scheduled", "brand"], sending: ["Sending", "brand"], done: ["Sent", "good"], cancelled: ["Stopped", "plain"] };
export function whoGets(a: Audience) {
  if (a.kind === "waitlist") return "The waitlist";
  if (a.kind === "interest") return "The interest list";
  const n = Object.keys(a.filters ?? {}).length;
  return n ? `Students, ${n} ${n === 1 ? "filter" : "filters"}` : "All students";
}
