"use client";
import { useState } from "react";
import { Alert, Empty, PageTitle, errorText, useData } from "@/components/ui";
import { api, getStore } from "@/lib/client";
import { downloadPdf } from "@/lib/download";
import { SAMPLE_RESUME } from "@/lib/sample";
import { LIMITS } from "@/lib/types";

type Draft = { id: string | null; title: string; content: string };

export default function Resumes() {
  const { data, error, setError, run } = useData();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > LIMITS.uploadBytes) {
      setError("Files can be up to 2 MB.");
    } else {
      setBusy(true);
      try {
        const form = new FormData();
        form.set("file", file);
        const { text } = await api<{ text: string }>("/api/extract", { method: "POST", body: form });
        setDraft({ id: null, title: file.name.replace(/\.[^.]+$/, "").slice(0, LIMITS.title), content: text });
      } catch (e) {
        setError(errorText(e));
      }
      setBusy(false);
    }
    input.value = ""; // allow the same file to be picked again
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const input = { title: draft.title.trim(), content: draft.content.trim() };
    if (!input.title || !input.content) return setError("Give the resume a title and some text.");
    const ok = await run(() => (draft.id ? getStore().updateResume(draft.id, input) : getStore().createResume(input)));
    if (ok) setDraft(null);
  }

  return (
    <>
      <PageTitle title="Resumes">
        <div className="flex flex-wrap gap-2">
          <label className="btn-ghost cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-brand-600">
            {busy ? "Reading..." : "Upload PDF / DOCX / TXT"}
            <input type="file" className="sr-only" accept=".pdf,.docx,.txt,.md" onChange={upload} disabled={busy} />
          </label>
          <button className="btn-primary" onClick={() => setDraft({ id: null, title: "", content: "" })}>New resume</button>
        </div>
      </PageTitle>
      <Alert>{error}</Alert>

      {draft && (
        <form onSubmit={save} className="card mb-6 space-y-3">
          <label className="block">
            <span className="label">Title</span>
            <input className="field" maxLength={LIMITS.title} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Resume text (headings such as Summary, Experience, Skills and Education work best)</span>
            <textarea className="field h-80 font-mono text-xs" maxLength={LIMITS.resume} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary">Save resume</button>
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>Cancel</button>
            {!draft.content && (
              <button type="button" className="btn-ghost" onClick={() => setDraft({ ...draft, title: draft.title || "Alex Rivera (sample)", content: SAMPLE_RESUME })}>
                Fill with a sample
              </button>
            )}
          </div>
        </form>
      )}

      {data && !data.resumes.length && !draft && (
        <Empty title="No resumes yet">Upload a file or write one to get a match score.</Empty>
      )}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {data?.resumes.map((r) => (
          <li key={r.id} className="card flex flex-col">
            <h2 className="truncate text-lg font-bold">{r.title}</h2>
            <p className="text-xs text-slate-500">Updated {new Date(r.updatedAt).toLocaleDateString()}</p>
            <p className="mt-2 line-clamp-4 flex-1 whitespace-pre-line text-sm text-slate-600">{r.content}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-ghost" onClick={() => setDraft({ id: r.id, title: r.title, content: r.content })}>Edit</button>
              <button className="btn-ghost" onClick={() => downloadPdf(r.content, r.title).catch((e) => setError(errorText(e)))}>PDF</button>
              <button
                className="btn-danger"
                onClick={() => {
                  if (window.confirm(`Delete "${r.title}"?`)) void run(() => getStore().deleteResume(r.id));
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
