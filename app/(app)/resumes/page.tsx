"use client";
import { Copy, Download, FileUp, Plus, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Empty, Modal, PageTitle, formatDay, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { api } from "@/lib/api-client";
import { downloadPdf } from "@/lib/download";
import { EXAMPLE_RESUME } from "@/lib/example";
import { LIMITS, type Resume } from "@/lib/types";

export default function Resumes() {
  const { data, run, error, setError } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  const [draft, setDraft] = useState<{ title: string; content: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"base" | "tailored">("base");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) setDraft({ title: "", content: "" });
  }, []);

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = ""; // allow the same file to be picked again
    if (!file) return;
    if (file.size > LIMITS.uploadBytes) return setError("Files can be up to 2 MB.");
    setBusy(true);
    const form = new FormData();
    form.set("file", new File([await file.arrayBuffer()], file.name, { type: file.type }));
    const result = await run(() => api<{ text: string }>("extract", "POST", form));
    setBusy(false);
    if (result) setDraft({ title: file.name.replace(/\.[^.]+$/, "").slice(0, LIMITS.title), content: result.text });
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const made = await run(() => api<Resume>("resumes", "POST", draft));
    if (made) router.push(`/resumes/${made.id}`);
  }

  const q = search.trim().toLowerCase();
  const shown = data.resumes.filter((r) => r.kind === tab && `${r.title} ${r.company} ${r.role}`.toLowerCase().includes(q));
  const count = (kind: string) => data.resumes.filter((r) => r.kind === kind).length;

  return (
    <>
      <PageTitle title="Resumes" intro="Your base resume and the versions cut for particular jobs.">
        <label className="btn-ghost cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-chalk-500">
          <FileUp className="h-4 w-4" aria-hidden />
          {busy ? "Reading..." : "Upload a file"}
          <input type="file" className="sr-only" accept=".pdf,.docx,.txt,.md" onChange={upload} disabled={busy} />
        </label>
        <button type="button" className="btn-primary" onClick={() => setDraft({ title: "", content: "" })}>
          <Plus className="h-4 w-4" aria-hidden /> New resume
        </button>
      </PageTitle>
      <Alert>{!draft && error}</Alert>

      {draft && (
        <Modal title="New resume" onClose={() => { setDraft(null); setError(""); }} wide>
          <form onSubmit={create} className="space-y-3">
            <Alert>{error}</Alert>
            <label className="block">
              <span className="label">Title</span>
              <input className="field" required maxLength={LIMITS.title} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="For example: General resume" />
            </label>
            <label className="block">
              <span className="label">Resume text</span>
              <textarea className="field h-72 font-mono text-xs" required maxLength={LIMITS.resume} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
              <span className="mt-1 block text-xs text-muted">Put your name on the first line. Use headings such as Summary, Experience, Skills and Education.</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary">Save resume</button>
              {!draft.content && (
                <button type="button" className="btn-ghost" onClick={() => setDraft({ title: draft.title || "Example resume", content: EXAMPLE_RESUME })}>
                  Fill in an example
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}

      {!!data.resumes.length && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Kind" className="flex rounded border border-rule bg-card p-1">
            {(["base", "tailored"] as const).map((k) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`btn btn-sm ${tab === k ? "bg-ink text-paper" : ""}`}>
                {k === "base" ? "Base resumes" : "Tailored versions"} ({count(k)})
              </button>
            ))}
          </div>
          <input type="search" aria-label="Search resumes" className="field max-w-xs" placeholder="Search resumes" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      )}

      {!shown.length && (
        <Empty
          title={q ? "Nothing matches that search" : tab === "base" ? "No resumes yet" : "No tailored versions yet"}
          text={q ? undefined : tab === "base" ? "Upload a PDF or Word file, or write one here." : "Tailor a resume to a job and save the version. It appears here."}
        >
          {!q && tab === "tailored" && <Link href="/tailor" className="btn-primary">Tailor a resume</Link>}
        </Empty>
      )}

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((r, i) => (
          <li key={r.id} className="card lift rise flex flex-col p-0" style={{ animationDelay: `${i * 50}ms` }}>
            <Link href={`/resumes/${r.id}`} className="block overflow-hidden rounded-t-md border-b border-rule bg-paper px-6 pt-5" aria-label={`Open ${r.title}`}>
              <span className="block h-40 overflow-hidden whitespace-pre-line rounded-t border border-b-0 border-rule bg-white px-4 py-3 text-[9px] leading-[1.45] text-[#3b463f]">
                {r.content}
              </span>
            </Link>
            <div className="flex flex-1 flex-col p-4">
              <h2 className="break-words text-lg font-bold">{r.title}</h2>
              <p className="text-xs text-muted">
                {r.kind === "tailored" && r.company ? `${r.role || "Role"} at ${r.company} · ` : ""}
                Updated {formatDay(r.updatedAt)}
                {r.isPrimary && " · Main resume"}
                {r.shareToken && " · Shared"}
              </p>
              {r.scoreAfter !== null && <p className="mt-2"><span className="chip bg-brand-100 text-brand-700">{r.scoreAfter}% match</span></p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                <Link href={`/resumes/${r.id}`} className="btn-ghost btn-sm">Edit</Link>
                <button type="button" className="btn-ghost btn-sm" onClick={() => downloadPdf(r.content, r.title, r.template)}>
                  <Download className="h-3.5 w-3.5" aria-hidden /> PDF
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={`Duplicate ${r.title}`}
                  title="Duplicate"
                  onClick={async () => {
                    const made = await run(() => api("resumes", "POST", { title: `${r.title} copy`.slice(0, LIMITS.title), content: r.content, template: r.template }));
                    if (made) toast("Copy added to your base resumes.");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                </button>
                {r.kind === "base" && !r.isPrimary && (
                  <button type="button" className="btn btn-sm" title="Use as main resume" aria-label={`Use ${r.title} as main resume`} onClick={() => run(() => api(`resumes/${r.id}`, "PATCH", { isPrimary: true }))}>
                    <Star className="h-3.5 w-3.5" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm ml-auto text-brick-800"
                  aria-label={`Delete ${r.title}`}
                  onClick={async () => {
                    if (await confirm("Delete this resume?", `"${r.title}" and its earlier drafts will be removed.`)) await run(() => api(`resumes/${r.id}`, "DELETE"));
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
