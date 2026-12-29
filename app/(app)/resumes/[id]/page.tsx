"use client";
import { Check, Download, X } from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ResumePaper } from "@/components/ResumePaper";
import { Alert, Empty, Modal, PageTitle, formatDay, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { atsChecks } from "@/lib/analyze";
import { api, errorText } from "@/lib/api-client";
import { coach, resumeBullets } from "@/lib/coach";
import { downloadPdf, downloadText, fileName } from "@/lib/download";
import { findSkills } from "@/lib/skills";
import { LIMITS, TEMPLATES, type Resume, type ResumeVersion, type Template } from "@/lib/types";

function Editor({ resume }: { resume: Resume }) {
  const { run, error, setError } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const [title, setTitle] = useState(resume.title);
  const [content, setContent] = useState(resume.content);
  const [template, setTemplate] = useState<Template>(resume.template);
  const [saving, setSaving] = useState(false);
  const [versions, setVersions] = useState<ResumeVersion[] | null>(null);
  const [view, setView] = useState<"write" | "preview">("write");
  const [days, setDays] = useState("30");
  const dirty = title !== resume.title || content !== resume.content || template !== resume.template;
  const checks = atsChecks(content);
  const skills = findSkills(content);
  const lines = resumeBullets(content);
  const weak = lines.map((line) => ({ line, advice: coach(line) })).filter((l) => l.advice.strength !== "strong");
  const share = resume.shareToken ? `${window.location.origin}/r/${resume.shareToken}` : "";

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save() {
    setSaving(true);
    const saved = await run(() => api<Resume>(`resumes/${resume.id}`, "PATCH", { title, content, template }));
    setSaving(false);
    if (saved) {
      setTitle(saved.title);
      setContent(saved.content);
      toast("Saved.");
    }
  }

  async function history() {
    try {
      setVersions(await api<ResumeVersion[]>(`resumes/${resume.id}/versions`));
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <>
      <Link href="/resumes" className="link text-sm">All resumes</Link>
      <PageTitle
        title={resume.title}
        intro={resume.kind === "tailored" ? `Tailored for ${resume.role || "a role"}${resume.company ? ` at ${resume.company}` : ""}.` : "Base resume. Tailored versions are cut from this."}
      >
        <Link href={`/tailor?resume=${resume.id}`} className="btn-ghost">Tailor to a job</Link>
        <button type="button" className="btn-ghost" onClick={() => downloadPdf(content, title, template).catch((e) => setError(errorText(e)))}>
          <Download className="h-4 w-4" aria-hidden /> PDF
        </button>
        <button type="button" className="btn-primary" onClick={save} disabled={!dirty || saving || !title.trim() || !content.trim()}>
          {saving ? "Saving..." : dirty ? "Save changes" : "Saved"}
        </button>
      </PageTitle>
      <Alert>{error}</Alert>

      <div className="seg mb-4 w-full xl:hidden [&>button]:flex-1" role="group" aria-label="View">
        {(["write", "preview"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className={`min-w-0 space-y-4 ${view === "write" ? "" : "hidden xl:block"}`}>
          <section className="card space-y-3">
            <label className="block">
              <span className="label">Title</span>
              <input className="field" maxLength={LIMITS.title} value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">Resume text</span>
              <textarea className="field h-[28rem] font-mono text-xs leading-5" maxLength={LIMITS.resume} value={content} onChange={(e) => setContent(e.target.value)} />
              <span className="mt-1 block text-right text-xs text-muted">{content.length.toLocaleString()} of {LIMITS.resume.toLocaleString()} characters</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost btn-sm" onClick={history}>Earlier drafts</button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => downloadText(content, fileName(title, "txt"))}>Download TXT</button>
            </div>
          </section>

          <section className="card">
            <h2 className="text-2xl">Screening checks</h2>
            <ul className="mt-3 grid gap-1.5 text-sm">
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-2">
                  {c.ok
                    ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-good-500" aria-label="Passed" />
                    : <X className="mt-0.5 h-4 w-4 shrink-0 text-brick-600" aria-label="Failed" />}
                  <span>{c.label}{!c.ok && <span className="text-muted">: {c.tip}</span>}</span>
                </li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-bold">Skills found ({skills.length})</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {skills.map((s) => <li key={s} className="chip bg-brand-100 text-brand-700">{s}</li>)}
              {!skills.length && <li className="text-sm text-muted">None from the built-in list yet.</li>}
            </ul>
          </section>

          <section className="card">
            <h2 className="text-2xl">Line coach</h2>
            {!lines.length && <p className="mt-2 text-sm text-muted">Start lines under Experience or Projects with a hyphen and each one is checked here.</p>}
            {!!lines.length && !weak.length && <p className="mt-2 text-sm text-good-700">All {lines.length} lines open clearly, carry a figure and read easily.</p>}
            {!!weak.length && <p className="mt-1 text-sm text-muted">{lines.length - weak.length} of {lines.length} lines are strong. The others could say more.</p>}
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
              {weak.map(({ line, advice }, i) => (
                <li key={i} className={`rounded-lg border-l-4 bg-sunk p-3 text-sm ${advice.strength === "weak" ? "border-brick-600" : "border-chalk-500"}`}>
                  <p className="font-semibold">{line}</p>
                  <p className="text-xs text-muted">{advice.tips.join(" ")}</p>
                </li>
              ))}
            </ul>
            {!!lines.length && (
              <button type="button" className="btn-ghost btn-sm mt-3" onClick={async () => {
                const result = await run(() => api<{ added: number }>("bullets", "POST", { items: lines.filter((l) => l.length <= LIMITS.bullet).slice(0, 100).map((text) => ({ text, tag: "From resume" })) }));
                if (result) toast(`Added ${result.added} to your achievements.`, "/bank");
              }}>Save these lines to Achievements</button>
            )}
          </section>

          <section className="card">
            <h2 className="text-2xl">Share a read-only link</h2>
            <p className="mt-1 text-sm text-muted">Anyone with the link can read this resume, including the contact details on it. Turning it off ends the link.</p>
            {share && (
              <p className="mt-2 text-sm">
                <strong>Opened {resume.shareViews} time{resume.shareViews === 1 ? "" : "s"}</strong>
                {resume.shareViewedAt && `, last on ${new Date(resume.shareViewedAt).toLocaleString()}`}.{" "}
                {resume.shareExpiresAt
                  ? new Date(resume.shareExpiresAt) > new Date() ? `Stops working on ${formatDay(resume.shareExpiresAt)}.` : "This link has expired."
                  : "It does not expire."}
                <span className="block text-xs text-muted">Every opening counts, your own included. Nothing about the reader is recorded.</span>
              </p>
            )}
            {share && (
              <div className="mt-3 flex flex-wrap gap-2">
                <input readOnly aria-label="Share link" className="field min-w-0 flex-1" value={share} onFocus={(e) => e.target.select()} />
                <button type="button" className="btn-ghost" onClick={() => navigator.clipboard.writeText(share).then(() => toast("Link copied."), () => setError("Copy is blocked in this browser."))}>Copy</button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {!share && (
                <select className="field w-auto" aria-label="How long the link works" value={days} onChange={(e) => setDays(e.target.value)}>
                  <option value="7">Works for 7 days</option>
                  <option value="30">Works for 30 days</option>
                  <option value="90">Works for 90 days</option>
                  <option value="">Does not expire</option>
                </select>
              )}
              <button type="button" className={share ? "btn-danger" : "btn-ghost"} onClick={() => run(() => api(`resumes/${resume.id}/share`, "POST", { on: !share, days: days ? Number(days) : null }))}>
                {share ? "Turn the link off" : "Create a link"}
              </button>
            </div>
          </section>
        </div>

        <div className={`min-w-0 ${view === "preview" ? "" : "hidden xl:block"}`}>
          <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="PDF layout">
            <span className="eyebrow mr-1">Layout</span>
            <span className="seg">
              {TEMPLATES.map((t) => (
                <button key={t} type="button" aria-pressed={template === t} onClick={() => setTemplate(t)}>{t}</button>
              ))}
            </span>
          </div>
          <ResumePaper content={content} template={template} />
        </div>
      </div>

      {versions && (
        <Modal title="Earlier drafts" onClose={() => setVersions(null)} wide>
          {!versions.length && <p className="text-sm text-muted">No earlier drafts yet. One is kept each time you save a change to the text.</p>}
          <ul className="space-y-3">
            {versions.map((v) => (
              <li key={v.id} className="rounded border border-rule p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{new Date(v.createdAt).toLocaleString()}</span>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={async () => {
                      setVersions(null);
                      if (await confirm("Put this draft back?", "Your current text is kept as an earlier draft. Unsaved edits are lost.", "Restore")) {
                        const saved = await run(() => api<Resume>(`resumes/${resume.id}`, "PATCH", { content: v.content }));
                        if (saved) setContent(saved.content);
                      }
                    }}
                  >
                    Restore
                  </button>
                </div>
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs text-muted">{v.content}</p>
                <p className="mt-1 text-xs text-muted">Saved {formatDay(v.createdAt)}</p>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}

export default function ResumePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data } = useWorkspace();
  const resume = data.resumes.find((r) => r.id === id);
  return resume ? (
    <Editor key={resume.id} resume={resume} />
  ) : (
    <Empty title="Resume not found" text="It may have been deleted."><Link href="/resumes" className="btn-primary">All resumes</Link></Empty>
  );
}
