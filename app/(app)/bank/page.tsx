"use client";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Alert, Empty, PageTitle, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { api } from "@/lib/api-client";
import { coach, resumeBullets } from "@/lib/coach";
import { LIMITS, type Bullet } from "@/lib/types";

const STRENGTH = { strong: "bg-good-100 text-good-700", fair: "bg-chalk-100 text-chalk-800", weak: "bg-brick-100 text-brick-800" };

function Card({ bullet }: { bullet: Bullet }) {
  const { run, setError } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(bullet.text);
  const [tag, setTag] = useState(bullet.tag);
  const advice = coach(editing ? text : bullet.text);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => api(`bullets/${bullet.id}`, "PATCH", { text, tag }))) setEditing(false);
  }

  return (
    <li className="card lift flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`chip capitalize ${STRENGTH[advice.strength]}`}>{advice.strength}</span>
        {bullet.tag && <span className="chip bg-sunk">{bullet.tag}</span>}
      </div>
      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <textarea className="field h-24" aria-label="Achievement" required maxLength={LIMITS.bullet} value={text} onChange={(e) => setText(e.target.value)} />
          <input className="field" aria-label="Label" placeholder="Label (optional)" maxLength={40} value={tag} onChange={(e) => setTag(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-primary btn-sm">Save</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditing(false); setText(bullet.text); setTag(bullet.tag); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <p className="break-words">{bullet.text}</p>
      )}
      {!!advice.tips.length && <ul className="list-disc pl-4 text-xs text-muted">{advice.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        {advice.skills.map((s) => <span key={s} className="chip bg-brand-100 text-brand-700">{s}</span>)}
        <span className="ml-auto flex">
          <button type="button" className="btn btn-sm" aria-label="Copy" title="Copy" onClick={() => navigator.clipboard.writeText(bullet.text).then(() => toast("Copied."), () => setError("Copy is blocked in this browser."))}><Copy className="h-3.5 w-3.5" aria-hidden /></button>
          <button type="button" className="btn btn-sm" aria-label="Edit" title="Edit" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" aria-hidden /></button>
          <button type="button" className="btn btn-sm text-brick-800" aria-label="Delete" title="Delete" onClick={async () => { if (await confirm("Delete this achievement?", "It stays on any resume that already uses it.")) await run(() => api(`bullets/${bullet.id}`, "DELETE")); }}><Trash2 className="h-3.5 w-3.5" aria-hidden /></button>
        </span>
      </div>
    </li>
  );
}

export default function Bank() {
  const { data, run, error } = useWorkspace();
  const { toast } = useFeedback();
  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [search, setSearch] = useState("");

  const lines = [...new Set(data.resumes.filter((r) => r.kind === "base").flatMap((r) => resumeBullets(r.content)))].filter((l) => l.length <= LIMITS.bullet);
  const known = new Set(data.bullets.map((b) => b.text.toLowerCase()));
  const missing = lines.filter((l) => !known.has(l.toLowerCase()));
  const q = search.trim().toLowerCase();
  const shown = data.bullets.filter((b) => !q || `${b.text} ${b.tag}`.toLowerCase().includes(q));
  const live = text.trim() ? coach(text) : null;

  async function add(event: React.FormEvent) {
    event.preventDefault();
    const result = await run(() => api<{ added: number }>("bullets", "POST", { items: [{ text, tag }] }));
    if (!result) return;
    toast(result.added ? "Saved to your achievements." : "You already have that one.");
    setText("");
  }

  const collect = async () => {
    const result = await run(() => api<{ added: number }>("bullets", "POST", { items: missing.slice(0, 100).map((t) => ({ text: t, tag: "From resume" })) }));
    if (result) toast(`Added ${result.added} line${result.added === 1 ? "" : "s"} from your resumes.`);
  };

  return (
    <>
      <PageTitle title="Achievements" intro="Your best lines, kept in one place and offered when an advert asks for them.">
        {!!missing.length && <button type="button" className="btn-ghost" onClick={collect}>Collect {Math.min(missing.length, 100)} from my resumes</button>}
      </PageTitle>
      <Alert>{error}</Alert>

      <form onSubmit={add} className="card space-y-3">
        <label className="block">
          <span className="label">Something you did</span>
          <textarea className="field h-20" required maxLength={LIMITS.bullet} value={text} onChange={(e) => setText(e.target.value)} placeholder="For example: Cut the nightly build from 40 minutes to 12 by caching dependencies" />
        </label>
        <div className="flex flex-wrap gap-2">
          <input className="field w-48" aria-label="Label" placeholder="Label (optional)" maxLength={40} value={tag} onChange={(e) => setTag(e.target.value)} />
          <button className="btn-primary">Save achievement</button>
          <span className="self-center text-xs text-muted">{text.length} of {LIMITS.bullet}</span>
        </div>
        {live && (
          <p className="flex flex-wrap items-center gap-2 text-sm" aria-live="polite">
            <span className={`chip capitalize ${STRENGTH[live.strength]}`}>{live.strength}</span>
            <span className="text-muted">{live.tips[0] ?? "Clear opening, a figure and a readable length."}</span>
          </p>
        )}
      </form>

      {data.bullets.length > 3 && <input type="search" className="field mt-5 max-w-xs" aria-label="Search achievements" placeholder="Search achievements" value={search} onChange={(e) => setSearch(e.target.value)} />}
      {!data.bullets.length ? (
        <div className="mt-5"><Empty title="Nothing saved yet" text="Write one above, or collect the lines already on your resumes." /></div>
      ) : (
        <>
          {!shown.length && <p className="mt-5 text-sm text-muted">Nothing matches that search.</p>}
          <ul className="stagger mt-5 grid gap-4 md:grid-cols-2">{shown.map((b) => <Card key={b.id} bullet={b} />)}</ul>
        </>
      )}
    </>
  );
}
