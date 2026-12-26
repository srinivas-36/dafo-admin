import type { Tone } from "@/components/ui";

export type Kind = "page" | "post" | "episode" | "job";
export type State = "draft" | "live" | "changed" | "scheduled" | "taken_down";
export type PageRow = { id: number; kind: Kind; slug: string; title: string; summary: string; cover: string; status: State; publish_at: string | null; published_at: string | null; updated: string; by: string };
export type Draft = Record<"title" | "summary" | "cover" | "cover_alt" | "seo_title" | "seo_description" | "html" | "author" | "video" | "location" | "job_type" | "apply_url", string | undefined>;
export type FullPage = PageRow & { draft: Partial<Draft>; slug_locked: boolean; versions: { version: number; by: string; at: string; title: string }[] };

export const STATES: Record<State, [string, Tone]> = { draft: ["Draft", "plain"], live: ["Live", "good"], changed: ["Live, with unpublished changes", "warn"], scheduled: ["Scheduled", "brand"], taken_down: ["Taken down", "plain"] };
export const KINDS: Record<Kind, { one: string; many: string; path: string; empty: string }> = {
  page: { one: "page", many: "pages", path: "/pages", empty: "Use pages for questions and answers, announcements, events and anything else you want to share by link." },
  post: { one: "blog post", many: "blog posts", path: "/blog", empty: "The first post you publish replaces the placeholder on the Blog page." },
  episode: { one: "episode", many: "episodes", path: "/episodes", empty: "The first episode you publish replaces the placeholder on the Episodes page." },
  job: { one: "job", many: "jobs", path: "/careers", empty: "The first job you publish replaces the placeholder on the Careers page." },
};
export const TEMPLATES: Record<Kind, { key: string; label: string; note: string; html: string }[]> = {
  page: [
    { key: "blank", label: "Empty page", note: "Write anything", html: "" },
    { key: "faq", label: "Questions and answers", note: "Each answer opens on a click", html: '<details><summary>First question</summary><p>Write the answer here.</p></details><details><summary>Second question</summary><p>Write the answer here.</p></details>' },
    { key: "announcement", label: "Announcement", note: "A short message with a button", html: '<p class="lead">Say the news in one or two sentences.</p><p>Add the details people need.</p><p><a class="button" href="/contact">Contact us</a></p>' },
    { key: "event", label: "Event", note: "When, where and how to join", html: "<table><tbody><tr><th>When</th><td>Day and time</td></tr><tr><th>Where</th><td>Place or link</td></tr></tbody></table><h2>What to expect</h2><p>Describe the event.</p>" },
  ],
  post: [{ key: "post", label: "Blog post", note: "", html: "" }],
  episode: [{ key: "episode", label: "Episode", note: "", html: "" }],
  job: [{ key: "job", label: "Job", note: "", html: "<h2>What you will do</h2><ul><li>First task</li></ul><h2>What we look for</h2><ul><li>First skill</li></ul>" }],
};
