"use client";

import { AlignCenter, AlignLeft, Bold, Code, Eraser, Eye, Image as ImageIcon, Italic, Link2, List, ListOrdered, Minus, MousePointerClick, PanelTop, Redo2, Table2, TvMinimalPlay, Underline, Undo2, UserRound, MessageCircleQuestion, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaDialog, type Media } from "@/components/media";
import { useSession } from "@/components/providers";
import { Button, Dialog, Field, Input, Problem, Select } from "@/components/ui";
import { post } from "@/lib/api";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const goodLink = (s: string) => /^(https?:\/\/|mailto:|tel:|\/|#)\S*$/i.test(s);
/** Accepts "example.com" and turns it into a full address. */
const fullLink = (s: string) => { const t = s.trim(); return goodLink(t) ? t : /^\S+@\S+\.\S+$/.test(t) ? `mailto:${t}` : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? `https://${t}` : ""; };
const BLOCK = /^(P|H[1-6]|UL|OL|BLOCKQUOTE|TABLE|DIV|DETAILS|FIGURE|PRE|HR|IFRAME)$/;

/** The text to save. Answers are folded on the website but always open here, and lists never sit inside a paragraph. */
function read(node: HTMLElement) {
  const copy = node.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("details").forEach((d) => d.removeAttribute("open"));
  copy.querySelectorAll("p").forEach((p) => { if (p.querySelector("ul, ol, table, p, h2, h3, h4, blockquote")) p.replaceWith(...p.childNodes); });
  while (copy.lastElementChild?.tagName === "P" && !copy.lastElementChild.textContent?.trim() && !copy.lastElementChild.querySelector("img, iframe")) copy.lastElementChild.remove();
  return copy.innerHTML;
}

/** Text copied from Word or a web page keeps its structure, not its colours and fonts. */
function plainStyle(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.body.querySelectorAll("*").forEach((n) => { n.removeAttribute("style"); n.removeAttribute("class"); });
  doc.body.querySelectorAll("span, font").forEach((n) => n.replaceWith(...n.childNodes));
  return doc.body.innerHTML;
}

function Tool({ label, icon: Icon, act, pressed }: { label: string; icon: LucideIcon; act: () => void; pressed?: boolean }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={pressed} onMouseDown={(e) => e.preventDefault()} onClick={act} className={`grid size-9 place-items-center rounded-[10px] ${pressed ? "bg-brand-soft text-brand-ink" : "text-soft hover:bg-sunken hover:text-ink"}`}><Icon size={18} /></button>;
}

type Ask = "link" | "button" | "video" | "image" | null;
type Props = { value: string; onChange: (html: string) => void; email?: boolean; disabled?: boolean };

/**
 * Write without knowing HTML, or switch to the HTML itself. Whatever enters the page from outside
 * (typed HTML, pasted text) goes through the server's cleaner before it is shown here.
 */
export function HtmlEditor({ value, onChange, email = false, disabled = false }: Props) {
  const { toast } = useSession();
  const box = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const picture = useRef<HTMLImageElement | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [noText, setNoText] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState({ bold: false, italic: false, underline: false, ul: false, ol: false, block: "p", table: false });
  const [editing, setEditing] = useState<{ alt: string; width: string } | null>(null);
  const [empty, setEmpty] = useState(!value);
  const start = useRef(value);

  const show = useCallback((html: string) => {
    if (!box.current) return;
    box.current.innerHTML = html;
    box.current.querySelectorAll("details").forEach((d) => { d.open = true; });
    setEmpty(!html);
  }, []);
  const inCode = code !== null;
  useEffect(() => {
    if (inCode) return;
    document.execCommand("defaultParagraphSeparator", false, "p");
    document.execCommand("styleWithCSS", false, "false");
    show(start.current);
  }, [inCode, show]);

  const cellOf = () => { const n = getSelection()?.anchorNode; const at = n instanceof Element ? n : n?.parentElement; const c = at?.closest("td, th"); return c && box.current?.contains(c) ? (c as HTMLTableCellElement) : null; };
  const look = useCallback(() => {
    const s = getSelection();
    if (!s?.rangeCount || !box.current?.contains(s.anchorNode)) return;
    range.current = s.getRangeAt(0).cloneRange();
    const at = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
    const special = at?.closest("p.lead") ? "lead" : "";
    const has = (c: string) => document.queryCommandState(c);
    setOn({ bold: has("bold"), italic: has("italic"), underline: has("underline"), ul: has("insertUnorderedList"), ol: has("insertOrderedList"), block: special || (at?.closest("blockquote") ? "blockquote" : at?.closest("h1,h2,h3,h4")?.tagName.toLowerCase() ?? "p"), table: !!at?.closest("td, th") });
  }, []);
  useEffect(() => { document.addEventListener("selectionchange", look); return () => document.removeEventListener("selectionchange", look); }, [look]);

  function changed() {
    const node = box.current;
    if (!node) return;
    const blank = !node.textContent?.trim() && !node.querySelector("img, iframe, table, hr");
    setEmpty(blank);
    const html = blank ? "" : read(node);
    start.current = html;
    onChange(html);
  }
  function focus() {
    box.current?.focus();
    const s = getSelection();
    if (!s) return;
    if (range.current && box.current?.contains(range.current.startContainer)) { s.removeAllRanges(); s.addRange(range.current); }
    else if (box.current) { s.selectAllChildren(box.current); s.collapseToEnd(); }
  }
  function command(name: string, arg?: string) { focus(); document.execCommand(name, false, arg); changed(); look(); }
  const insert = (html: string) => command("insertHTML", html);
  /** Puts a block after the paragraph the cursor is in, never inside it. */
  function insertBlock(html: string) {
    focus();
    let at: Node | null = getSelection()?.anchorNode ?? null;
    while (at && at.parentNode !== box.current) at = at.parentNode;
    const holder = document.createElement("template");
    holder.innerHTML = `${html}<p><br></p>`;
    const last = holder.content.lastElementChild!;
    if (at instanceof HTMLElement && BLOCK.test(at.tagName)) { const blank = !at.textContent?.trim() && !at.querySelector("img, iframe"); at.after(holder.content); if (blank) at.remove(); }
    else box.current?.append(holder.content);
    const s = getSelection();
    s?.selectAllChildren(last);
    s?.collapseToStart();
    changed();
  }
  function block(kind: string) {
    if (kind === "lead") { command("formatBlock", "p"); const n = getSelection()?.anchorNode; (n instanceof Element ? n : n?.parentElement)?.closest("p")?.classList.add("lead"); changed(); look(); return; }
    if (on.block === "blockquote" && kind !== "blockquote") command("outdent");
    command("formatBlock", kind);
    const n = getSelection()?.anchorNode;
    (n instanceof Element ? n : n?.parentElement)?.closest(".lead")?.classList.remove("lead");
    changed();
    look();
  }
  function table(action: "row" | "column" | "drop-row" | "drop-column" | "drop") {
    const cell = cellOf();
    const grid = cell?.closest("table");
    if (!cell || !grid) return;
    const row = cell.parentElement as HTMLTableRowElement;
    const i = cell.cellIndex;
    if (action === "row") { const next = document.createElement("tr"); [...row.cells].forEach(() => { const td = document.createElement("td"); td.innerHTML = "<br>"; next.append(td); }); (row.closest("thead") ? grid.tBodies[0] : row.parentElement)?.insertBefore(next, row.closest("thead") ? grid.tBodies[0]?.firstChild ?? null : row.nextSibling); }
    if (action === "column") [...grid.rows].forEach((r) => { const next = document.createElement(r.cells[i]?.tagName === "TH" ? "th" : "td"); next.innerHTML = "<br>"; r.cells[i]?.after(next); });
    if (action === "drop-row") { row.remove(); if (!grid.rows.length) grid.remove(); }
    if (action === "drop-column") { [...grid.rows].forEach((r) => r.cells[i]?.remove()); if (!grid.querySelector("td, th")) grid.remove(); }
    if (action === "drop") grid.remove();
    changed();
  }
  async function cleaned(html: string) { return (await post<{ html: string }>("clean-html", { html, email })).html; }
  async function paste(data: DataTransfer) {
    const html = data.getData("text/html");
    const plain = data.getData("text/plain");
    if (!html) return insert(plain.split(/\n{2,}/).map((p) => (plain.includes("\n\n") ? `<p>${esc(p).replace(/\n/g, "<br>")}</p>` : esc(p).replace(/\n/g, "<br>"))).join(""));
    try { const safe = await cleaned(plainStyle(html)); insert(safe); } catch (e) { toast((e as Error).message); }
  }
  async function leaveCode() {
    setBusy(true);
    try {
      const html = await cleaned(code ?? "");
      if (html.replace(/\s/g, "").length < (code ?? "").replace(/\s/g, "").length * 0.9) toast("Parts that are not allowed were removed");
      start.current = html;
      onChange(html);
      setCode(null);
    } catch (e) { toast((e as Error).message); }
    setBusy(false);
  }
  function open(kind: Ask) {
    look();
    setText(getSelection()?.toString().trim() ?? "");
    const n = getSelection()?.anchorNode;
    setUrl((kind === "link" && (n instanceof Element ? n : n?.parentElement)?.closest("a")?.getAttribute("href")) || "");
    setNoText(range.current?.collapsed ?? true);
    setError("");
    setAsk(kind);
  }
  function answer(event: React.FormEvent) {
    event.preventDefault();
    if (ask === "video") {
      const yt = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
      const vimeo = url.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)/);
      if (!yt && !vimeo) return setError("Paste a YouTube or Vimeo link.");
      const src = yt ? `https://www.youtube-nocookie.com/embed/${yt[1]}` : `https://player.vimeo.com/video/${vimeo![1]}`;
      setAsk(null);
      return insertBlock(`<iframe src="${src}" title="${esc(text || "Video")}" loading="lazy" allowfullscreen="" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"></iframe>`);
    }
    const link = fullLink(url);
    if (!link) return setError("Enter a full address, such as https://dafotalk.com.");
    setAsk(null);
    if (ask === "button") insertBlock(`<p><a class="button" href="${esc(link)}">${esc(text)}</a></p>`);
    else if (range.current && !range.current.collapsed) command("createLink", link);
    else { const n = range.current?.startContainer; const a = (n instanceof Element ? n : n?.parentElement)?.closest("a"); if (a && box.current?.contains(a)) { a.setAttribute("href", link); changed(); } else insert(`<a href="${esc(link)}">${esc(text || link)}</a>`); }
  }
  function choose(m: Media) {
    setAsk(null);
    insertBlock(email ? `<p><img src="${esc(m.url)}" alt="${esc(m.alt)}"></p>` : `<figure><img src="${esc(m.url)}" alt="${esc(m.alt)}"></figure>`);
  }
  const gap = <span aria-hidden className="mx-1 h-6 w-px bg-line" />;
  return (
    <div className="rounded-[18px] border border-line bg-card">
      {!disabled && <div role="toolbar" aria-label="Text tools" className="sticky top-[68px] z-10 flex flex-wrap items-center gap-0.5 rounded-t-[18px] border-b border-line bg-card px-3 py-2">
        {code === null ? <>
          <Select aria-label="Text style" className="!w-36 !py-1.5" value={on.block === "h1" ? "h2" : on.block} onChange={(e) => block(e.target.value)}><option value="p">Text</option><option value="h2">Heading</option><option value="h3">Smaller heading</option><option value="h4">Small bold line</option><option value="lead">Large intro</option><option value="blockquote">Quote</option></Select>
          {gap}<Tool label="Bold" icon={Bold} act={() => command("bold")} pressed={on.bold} /><Tool label="Italic" icon={Italic} act={() => command("italic")} pressed={on.italic} /><Tool label="Underline" icon={Underline} act={() => command("underline")} pressed={on.underline} /><Tool label="Link" icon={Link2} act={() => open("link")} />
          {gap}<Tool label="Bullet list" icon={List} act={() => command("insertUnorderedList")} pressed={on.ul} /><Tool label="Numbered list" icon={ListOrdered} act={() => command("insertOrderedList")} pressed={on.ol} /><Tool label="Align left" icon={AlignLeft} act={() => command("justifyLeft")} /><Tool label="Centre" icon={AlignCenter} act={() => command("justifyCenter")} />
          {gap}<Tool label="Picture" icon={ImageIcon} act={() => open("image")} />{!email && <Tool label="Video" icon={TvMinimalPlay} act={() => open("video")} />}<Tool label="Button" icon={MousePointerClick} act={() => open("button")} />
          <Tool label="Table" icon={Table2} act={() => insertBlock("<table><thead><tr><th>Heading</th><th>Heading</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table>")} />
          {!email && <><Tool label="Box" icon={PanelTop} act={() => insertBlock('<div class="note"><p>Write in the box</p></div>')} /><Tool label="Question and answer" icon={MessageCircleQuestion} act={() => insertBlock('<details open=""><summary>Question</summary><p>Answer</p></details>')} /></>}
          {email && <Tool label="Their name" icon={UserRound} act={() => insert("{{name}}")} />}<Tool label="Line" icon={Minus} act={() => insertBlock("<hr>")} />
          {gap}<Tool label="Remove styling" icon={Eraser} act={() => command("removeFormat")} /><Tool label="Undo" icon={Undo2} act={() => command("undo")} /><Tool label="Redo" icon={Redo2} act={() => command("redo")} />
        </> : <span className="px-2 font-semibold">HTML</span>}
        <span className="ml-auto">{code === null ? <Button look="quiet" onClick={() => setCode(start.current)}><Code size={17} aria-hidden /> HTML</Button> : <Button busy={busy} onClick={() => void leaveCode()}><Eye size={17} aria-hidden /> Back to visual</Button>}</span>
      </div>}
      {!disabled && code === null && on.table && <div className="flex flex-wrap gap-1 border-b border-line bg-sunken/50 px-3 py-1.5" onMouseDown={(e) => e.preventDefault()}>{([["row", "Add row"], ["column", "Add column"], ["drop-row", "Delete row"], ["drop-column", "Delete column"], ["drop", "Delete table"]] as const).map(([a, l]) => <Button key={a} look="quiet" className="!min-h-8 !px-2.5 text-[13px]" onClick={() => table(a)}>{l}</Button>)}</div>}
      {code !== null ? <textarea aria-label="HTML" spellCheck={false} value={code} onChange={(e) => { setCode(e.target.value); onChange(e.target.value); }} className="block min-h-[420px] w-full resize-y rounded-b-[18px] bg-card p-6 font-mono text-[13.5px] leading-relaxed !outline-none" /> : (
        <div ref={box} role="textbox" aria-multiline aria-label="Page text" contentEditable={!disabled} suppressContentEditableWarning data-placeholder="Start writing" className={`prose min-h-[420px] px-6 py-6 break-words sm:px-9 ${empty ? "empty" : ""}`}
          onInput={changed} onBlur={changed}
          onPaste={(e) => { e.preventDefault(); void paste(e.clipboardData); }} onDrop={(e) => { e.preventDefault(); void paste(e.dataTransfer); }}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopPropagation(); open("link"); } }}
          onClick={(e) => { const t = e.target as HTMLElement; if (t.closest("a, summary")) e.preventDefault(); if (t instanceof HTMLImageElement && !disabled) { picture.current = t; setEditing({ alt: t.alt, width: t.style.width || "" }); } }} />
      )}
      {ask === "image" && <MediaDialog pick={choose} close={() => setAsk(null)} />}
      {ask && ask !== "image" && (
        <Dialog title={ask === "link" ? "Add a link" : ask === "button" ? "Add a button" : "Add a video"} onClose={() => setAsk(null)}>
          <form onSubmit={answer} className="space-y-4">
            {(ask === "button" || (ask === "link" && noText)) && <Field label={ask === "button" ? "Words on the button" : "Words to show"}>{(id) => <Input id={id} required={ask === "button"} maxLength={120} value={text} onChange={(e) => setText(e.target.value)} />}</Field>}
            <Field label={ask === "video" ? "YouTube or Vimeo link" : "Where it goes"} help={ask === "video" ? undefined : "A web address, an email address, or a page such as /contact."}>{(id) => <Input id={id} required autoFocus value={url} onChange={(e) => setUrl(e.target.value)} />}</Field>
            {error && <Problem>{error}</Problem>}
            <div className="flex justify-end gap-2">{ask === "link" && url && <Button look="quiet" onClick={() => { setAsk(null); command("unlink"); }}>Remove link</Button>}<Button onClick={() => setAsk(null)}>Cancel</Button><Button type="submit" look="main">Add</Button></div>
          </form>
        </Dialog>
      )}
      {editing && (
        <Dialog title="Picture" onClose={() => setEditing(null)}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const p = picture.current; if (p) { p.alt = editing.alt; p.style.width = editing.width; if (!editing.width) p.removeAttribute("style"); changed(); } setEditing(null); }}>
            <Field label="What it shows" help="Read aloud to people who cannot see it, and used by Google.">{(id) => <Input id={id} maxLength={300} value={editing.alt} onChange={(e) => setEditing({ ...editing, alt: e.target.value })} />}</Field>
            <Field label="Size">{(id) => <Select id={id} value={editing.width} onChange={(e) => setEditing({ ...editing, width: e.target.value })}><option value="">Its own size</option><option value="100%">Full width</option><option value="75%">Three quarters</option><option value="50%">Half</option><option value="25%">Quarter</option></Select>}</Field>
            <div className="flex justify-between"><Button look="danger" onClick={() => { const p = picture.current; (p?.closest("figure") ?? p)?.remove(); changed(); setEditing(null); }}>Remove picture</Button><Button type="submit" look="main">Save</Button></div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
