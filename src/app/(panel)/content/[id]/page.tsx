"use client";
/* eslint-disable @next/next/no-img-element */

import { ArrowLeft, CalendarClock, Copy, ExternalLink, Eye, ImagePlus, Monitor, Moon, Smartphone, Sun, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HtmlEditor } from "@/components/editor";
import { MediaDialog } from "@/components/media";
import { useSession } from "@/components/providers";
import { ActionDialog, Area, Badge, Button, Card, Dialog, Field, Input, Loading, Problem, Tabs, useTitle } from "@/components/ui";
import { ApiError, patch, post, remove } from "@/lib/api";
import { when } from "@/lib/format";
import { KINDS, STATES, type Draft, type FullPage } from "@/lib/pages";
import { SITE_CSS } from "@/lib/site-css";
import { useData } from "@/lib/use-data";

const SITE = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "").replace(/\/$/, "");

export default function ContentEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useData<FullPage>(`pages/${id}`);
  if (error) return <Problem retry={reload}>{error}</Problem>;
  if (!data) return <Card><Loading /></Card>;
  return <Editor first={data} />;
}

type Doing = "publish" | "schedule" | "take-down" | "delete" | null;
function Editor({ first }: { first: FullPage }) {
  const router = useRouter();
  const { can, toast } = useSession();
  const [page, setPage] = useState(first);
  const [draft, setDraft] = useState<Partial<Draft>>(first.draft);
  const [saved, setSaved] = useState<Partial<Draft>>(first.draft);
  const [slug, setSlug] = useState(first.slug);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [doing, setDoing] = useState<Doing>(null);
  const [preview, setPreview] = useState(false);
  const [picking, setPicking] = useState(false);
  const [round, setRound] = useState(0);
  const [at, setAt] = useState("");
  useTitle(draft.title || "Untitled");
  const edit = can("content.edit");
  const publish = can("content.publish");
  const kind = KINDS[page.kind];
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved) || slug !== page.slug;
  const [state, tone] = STATES[page.status];
  const online = page.status === "live" || page.status === "changed" || (page.status === "scheduled" && !!page.published_at);
  const address = `${kind.path}/${slug}`;
  const set = (name: keyof Draft, value: string) => setDraft((old) => ({ ...old, [name]: value }));

  async function save(quiet = false) {
    if (!dirty) return true;
    setBusy(true);
    setErrors({});
    const sent = draft;
    try {
      const next = await patch<FullPage>(`pages/${page.id}`, { updated: page.updated, slug: page.slug_locked ? undefined : slug, draft: sent });
      // The text stays as typed, so the cursor does not jump.
      const merged = { ...next.draft, html: sent.html };
      setPage(next);
      setSlug(next.slug);
      setSaved(merged);
      setDraft((now) => (now === sent ? merged : now));
      if (!quiet) toast("Saved");
      return true;
    } catch (e) {
      setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { detail: (e as Error).message });
      return false;
    } finally { setBusy(false); }
  }
  async function act(action: string, body?: object) {
    if (action !== "take-down" && action !== "unschedule" && !(await save(true))) throw new Error("Fix the problems shown on the page first.");
    const next = await post<FullPage>(`pages/${page.id}/${action}`, body);
    setPage(next);
    return next;
  }
  const quick = async (job: () => Promise<unknown>) => { try { await job(); } catch (e) { toast((e as Error).message); } };

  const saveNow = useRef(save);
  useEffect(() => { saveNow.current = save; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void saveNow.current(); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [dirty]);

  const other = Object.entries(errors).filter(([k]) => !["title", "summary", "slug", "video", "apply_url", "seo_title", "seo_description", "cover_alt", "author", "location", "job_type"].includes(k));
  const field = (name: keyof Draft, label: string, help?: string, placeholder?: string) => <Field label={label} help={help} error={errors[name]}>{(f) => <Input id={f} disabled={!edit} placeholder={placeholder} value={draft[name] ?? ""} onChange={(e) => set(name, e.target.value)} />}</Field>;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Link href={`/content?tab=${page.kind}`} onClick={(e) => { if (dirty && !confirm("Leave without saving your changes?")) e.preventDefault(); }} className="inline-flex items-center gap-1.5 font-semibold text-soft hover:text-ink"><ArrowLeft size={16} aria-hidden /> Content</Link>
        <Badge tone={tone}>{state}{page.status === "scheduled" && ` for ${when(page.publish_at)}`}</Badge>
        <span className="text-[13px] text-faint" aria-live="polite">{dirty ? "Not saved yet" : "All changes saved"}</span>
        <span className="ml-auto flex flex-wrap gap-2.5">
          {online && SITE && <a href={`${SITE}${kind.path}/${page.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 font-bold text-soft hover:bg-sunken"><ExternalLink size={16} aria-hidden /> Open</a>}
          <Button onClick={() => setPreview(true)}><Eye size={17} aria-hidden /> Preview</Button>
          {edit && <Button busy={busy} disabled={!dirty} onClick={() => void save()}>Save draft</Button>}
          {publish && <Button look="main" disabled={busy || (page.status === "live" && !dirty)} onClick={() => setDoing("publish")}>{online ? "Publish changes" : "Publish"}</Button>}
        </span>
      </div>
      {other.map(([k, v]) => <div key={k} className="mb-4"><Problem>{v}</Problem></div>)}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-4">
          <div>
            <textarea aria-label="Title" rows={1} disabled={!edit} maxLength={140} placeholder="Title" value={draft.title ?? ""} onChange={(e) => set("title", e.target.value.replace(/\n/g, ""))} className="field-sizing-content w-full resize-none bg-transparent text-[30px] leading-tight font-extrabold tracking-tight !outline-none placeholder:text-faint sm:text-[36px]" />
            {errors.title && <p role="alert" className="text-[13px] font-medium text-bad">{errors.title}</p>}
            <textarea aria-label="Short introduction" rows={1} disabled={!edit} maxLength={400} placeholder="Short introduction, shown under the title and in lists" value={draft.summary ?? ""} onChange={(e) => set("summary", e.target.value.replace(/\n/g, " "))} className="field-sizing-content mt-2 w-full resize-none bg-transparent text-[17px] text-soft !outline-none placeholder:text-faint" />
          </div>
          {page.kind === "episode" && <Card>{field("video", "Video", "The episode shows at the top of its page.", "Paste a YouTube link")}</Card>}
          <HtmlEditor key={round} value={draft.html ?? ""} disabled={!edit} onChange={(html) => set("html", html)} />
        </div>
        <div className="space-y-5">
          {publish && <Card title="Publishing">
            <div className="grid gap-2.5">
              {page.status === "scheduled" ? <Button onClick={() => void quick(async () => { await act("unschedule"); toast("Schedule cancelled"); })}>Cancel the schedule</Button> : <Button onClick={() => setDoing("schedule")}><CalendarClock size={16} aria-hidden /> Publish later</Button>}
              {online && <Button onClick={() => setDoing("take-down")}>Take down</Button>}
            </div>
          </Card>}
          <Card title="Picture">
            {draft.cover ? <div className="space-y-3"><img src={draft.cover} alt="" className="aspect-[16/9] w-full rounded-[14px] object-cover" />{field("cover_alt", "What it shows")}{edit && <div className="flex gap-2"><Button onClick={() => setPicking(true)}>Change</Button><Button look="quiet" onClick={() => setDraft((d) => ({ ...d, cover: "", cover_alt: "" }))}>Remove</Button></div>}</div>
              : <button type="button" disabled={!edit} onClick={() => setPicking(true)} className="grid w-full place-items-center gap-2 rounded-[14px] border-2 border-dashed border-line py-8 font-semibold text-soft hover:border-brand/50"><ImagePlus size={24} aria-hidden />Add a picture</button>}
          </Card>
          <Card title="Details"><div className="space-y-4">
            <Field label="Address" error={errors.slug} help={page.slug_locked ? "Fixed after publishing, so shared links keep working." : "Small letters, numbers and dashes."}>{(f) => <div className="flex items-center gap-1.5"><span className="text-soft">{kind.path}/</span><Input id={f} disabled={!edit || page.slug_locked} maxLength={80} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))} /></div>}</Field>
            {page.kind === "post" && field("author", "Author (optional)")}
            {page.kind === "job" && <>{field("location", "Location (optional)", undefined, "Remote, or a city")}{field("job_type", "Type (optional)", undefined, "Full time")}{field("apply_url", "Where to apply", "A link, or mailto: with an email address.", "mailto:jobs@example.com")}</>}
          </div></Card>
          <Card title="On Google"><div className="space-y-4">
            <div className="rounded-[14px] border border-line p-4"><p className="text-[13px] break-all text-faint">{(SITE || "dafotalk.com").replace(/^https?:\/\//, "")}{address}</p><p className="mt-0.5 text-[17px] leading-snug break-words text-[#1a0dab] dark:text-[#8ab4f8]">{draft.seo_title || draft.title || "Title"}</p><p className="mt-1 line-clamp-3 text-[13px] text-soft">{draft.seo_description || draft.summary || "The introduction shows here."}</p></div>
            <Field label="Title for Google (optional)" error={errors.seo_title} help={`${(draft.seo_title ?? "").length} of 70`}>{(f) => <Input id={f} disabled={!edit} maxLength={70} value={draft.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} />}</Field>
            <Field label="Text for Google (optional)" error={errors.seo_description} help={`${(draft.seo_description ?? "").length} of 170`}>{(f) => <Area id={f} rows={3} disabled={!edit} maxLength={170} value={draft.seo_description ?? ""} onChange={(e) => set("seo_description", e.target.value)} />}</Field>
          </div></Card>
          {page.versions.length > 0 && <Card title="Earlier versions" flush><ul className="max-h-72 overflow-y-auto">{page.versions.map((v) => <li key={v.version} className="flex items-center gap-2 border-t border-line px-6 py-3"><span className="min-w-0 flex-1"><b>Version {v.version}</b><span className="block text-[13px] text-soft">{v.by}, {when(v.at)}</span></span>{edit && <Button onClick={() => { if (!dirty || confirm("Replace your unsaved changes with this version?")) void quick(async () => { const next = await post<FullPage>(`pages/${page.id}/restore`, { version: v.version }); setPage(next); setDraft(next.draft); setSaved(next.draft); setRound(round + 1); toast("This version is now your draft"); }); }}>Use</Button>}</li>)}</ul></Card>}
          {edit && <div className="flex justify-between"><Button look="quiet" onClick={() => void quick(async () => { const next = await act("copy"); toast("Copied"); router.push(`/content/${next.id}`); })}><Copy size={16} aria-hidden /> Make a copy</Button>{publish && !online && <Button look="quiet" onClick={() => setDoing("delete")}><Trash2 size={16} aria-hidden /> Delete</Button>}</div>}
        </div>
      </div>
      {picking && <MediaDialog close={() => setPicking(false)} pick={(m) => { setDraft((d) => ({ ...d, cover: m.url, cover_alt: m.alt })); setPicking(false); }} />}
      {preview && <Preview kind={page.kind} draft={draft} close={() => setPreview(false)} />}
      {doing === "publish" && <ActionDialog reason={false} title={online ? "Publish your changes?" : "Publish this page?"} button="Publish" explain={`Everyone can read it at ${address} within a minute.`} onClose={() => setDoing(null)} run={async () => { await act("publish"); toast("Published"); }} />}
      {doing === "schedule" && <ActionDialog reason={false} title="Publish later" button="Schedule" explain="Changes you save before then are included." onClose={() => setDoing(null)} run={async () => { await act("schedule", { at: at ? new Date(at).toISOString() : "" }); toast("Scheduled"); }}
        extra={<Field label="When" help="In your own time zone.">{(f) => <Input id={f} type="datetime-local" required value={at} onChange={(e) => setAt(e.target.value)} />}</Field>} />}
      {doing === "take-down" && <ActionDialog danger reason={false} title="Take this page down?" button="Take down" explain="Visitors who open it see a not found page. Your text stays here, and you can publish it again." onClose={() => setDoing(null)} run={async () => { await act("take-down"); toast("Taken down"); }} />}
      {doing === "delete" && <ActionDialog danger reason={false} title="Delete this page?" button="Delete" explain="The page and its earlier versions are deleted. This cannot be undone." onClose={() => setDoing(null)} run={async () => { await remove(`pages/${page.id}`); toast("Deleted"); setSaved(draft); router.replace(`/content?tab=${page.kind}`); }} />}
    </>
  );
}

const esc = (s = "") => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function Preview({ kind, draft: d, close }: { kind: string; draft: Partial<Draft>; close: () => void }) {
  const [size, setSize] = useState<"desktop" | "phone">("desktop");
  const [dark, setDark] = useState(true);
  const video = '<div class="video">Video</div>';
  const meta = kind === "job" ? [d.location, d.job_type].filter(Boolean).join(", ") : [d.author && `By ${d.author}`, kind === "page" ? "" : new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(", ");
  const html = `<!DOCTYPE html><html${dark ? ' data-look="dark"' : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${SITE_CSS}</style></head><body><main><h1>${esc(d.title)}</h1>${meta ? `<p class="meta">${esc(meta)}</p>` : ""}${d.summary ? `<p class="lede">${esc(d.summary)}</p>` : ""}${d.apply_url ? '<p class="apply"><a class="button">Apply</a></p>' : ""}${d.video ? `<div class="cover">${video}</div>` : d.cover ? `<img class="cover" src="${esc(d.cover)}" alt="">` : ""}<div class="body">${(d.html ?? "").replace(/<iframe[\s\S]*?<\/iframe>/gi, video)}</div></main></body></html>`;
  return (
    <Dialog wide title="Preview" onClose={close}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={size} onChange={setSize} items={[{ value: "desktop", label: "Computer" }, { value: "phone", label: "Phone" }]} />
        <span className="flex items-center gap-2 text-soft">{size === "phone" ? <Smartphone size={18} aria-hidden /> : <Monitor size={18} aria-hidden />}<Button onClick={() => setDark(!dark)}>{dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}{dark ? "Light" : "Dark"}</Button></span>
      </div>
      <iframe title="Preview" sandbox="allow-same-origin" srcDoc={html} className={`mx-auto block h-[65vh] rounded-[18px] border border-line ${size === "phone" ? "w-[375px] max-w-full" : "w-full"}`} />
      <p className="mt-3 text-[13px] text-faint">Shows your text as it is now, saved or not. The website adds its own menu and footer.</p>
    </Dialog>
  );
}
