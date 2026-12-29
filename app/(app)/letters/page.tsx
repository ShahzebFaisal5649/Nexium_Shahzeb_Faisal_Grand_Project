"use client";
import { Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Empty, PageTitle, formatDay, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { api, errorText } from "@/lib/api-client";
import { downloadPdf, downloadText, fileName } from "@/lib/download";
import { LIMITS, type Letter } from "@/lib/types";

function LetterEditor({ letter, onDeleted }: { letter: Letter; onDeleted: () => void }) {
  const { data, run, setError } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const [title, setTitle] = useState(letter.title);
  const [content, setContent] = useState(letter.content);
  const [applicationId, setApplicationId] = useState(letter.applicationId ?? "");
  const dirty = title !== letter.title || content !== letter.content || applicationId !== (letter.applicationId ?? "");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (await run(() => api(`letters/${letter.id}`, "PATCH", { title, content, applicationId: applicationId || null }))) toast("Saved.");
  }

  return (
    <form onSubmit={save} className="card rise space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Title</span>
          <input className="field" required maxLength={LIMITS.title} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span className="label">For application</span>
          <select className="field" value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
            <option value="">Not linked</option>
            {data.applications.map((a) => <option key={a.id} value={a.id}>{a.role} at {a.company}</option>)}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="label">Letter</span>
        <textarea className="field h-[26rem] font-display text-lg leading-8" required maxLength={LIMITS.letter} value={content} onChange={(e) => setContent(e.target.value)} />
      </label>
      {content.includes("[") && <p className="text-sm text-chalk-800">There is still a bracketed line to replace with your own words.</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={!dirty}>{dirty ? "Save changes" : "Saved"}</button>
        <button type="button" className="btn-ghost" onClick={() => navigator.clipboard.writeText(content).then(() => toast("Copied."), () => setError("Copy is blocked in this browser."))}>Copy</button>
        <button type="button" className="btn-ghost" onClick={() => downloadPdf(content, title, "letter").catch((e) => setError(errorText(e)))}>
          <Download className="h-4 w-4" aria-hidden /> PDF
        </button>
        <button type="button" className="btn-ghost" onClick={() => downloadText(content, fileName(title, "txt"))}>TXT</button>
        <button
          type="button"
          className="btn-danger ml-auto"
          onClick={async () => {
            if (!(await confirm("Delete this letter?", `"${letter.title}" will be removed.`))) return;
            if (await run(() => api(`letters/${letter.id}`, "DELETE"))) onDeleted();
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </button>
      </div>
    </form>
  );
}

export default function Letters() {
  const { data, error } = useWorkspace();
  const [openId, setOpenId] = useState("");

  useEffect(() => setOpenId(new URLSearchParams(window.location.search).get("open") ?? ""), []);
  const open = data.letters.find((l) => l.id === openId) ?? data.letters[0];

  return (
    <>
      <PageTitle title="Cover letters" intro="Drafts you saved, ready to finish in your own words.">
        <Link href="/tailor" className="btn-primary">Draft a new letter</Link>
      </PageTitle>
      <Alert>{error}</Alert>
      {!open ? (
        <Empty title="No letters yet" text="Paste a job on the Tailor page, draft a letter and save it. It appears here.">
          <Link href="/tailor" className="btn-primary">Go to Tailor</Link>
        </Empty>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <ul className="max-h-72 space-y-2 overflow-y-auto lg:max-h-[40rem]">
            {data.letters.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  aria-current={l.id === open.id}
                  onClick={() => setOpenId(l.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${l.id === open.id ? "border-brand-600 bg-card shadow-lift" : "border-rule bg-card hover:border-ink/40"}`}
                >
                  <span className="block truncate font-semibold">{l.title}</span>
                  <span className="text-xs text-muted">Updated {formatDay(l.updatedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          <LetterEditor key={open.id} letter={open} onDeleted={() => setOpenId("")} />
        </div>
      )}
    </>
  );
}
