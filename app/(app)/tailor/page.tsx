"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Download, X } from "lucide-react";
import { Alert, Empty, PageTitle, ScoreRing, errorText, useData } from "@/components/ui";
import MatchScene from "@/components/LazyMatchScene";
import { analyze } from "@/lib/analyze";
import { coverLetter } from "@/lib/cover-letter";
import { compareLines } from "@/lib/diff";
import { api, getStore } from "@/lib/client";
import { downloadPdf, downloadText, fileName } from "@/lib/download";
import { SAMPLE_COMPANY, SAMPLE_JOB, SAMPLE_ROLE } from "@/lib/sample";
import type { TailorResult } from "@/lib/tailor-local";
import { LIMITS } from "@/lib/types";

const Chips = ({ title, items, tone }: { title: string; items: string[]; tone: string }) => (
  <div>
    <h3 className="text-sm font-semibold">{title} ({items.length})</h3>
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((s) => <li key={s} className={`chip ${tone}`}>{s}</li>)}
      {!items.length && <li className="text-sm text-slate-500">None</li>}
    </ul>
  </div>
);

export default function Tailor() {
  const { data, error, setError, run } = useData();
  const [resumeId, setResumeId] = useState("");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [job, setJob] = useState("");
  const [result, setResult] = useState<TailorResult | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const [compare, setCompare] = useState(false);
  const [letter, setLetter] = useState("");

  const resume = data?.resumes.find((r) => r.id === resumeId) ?? data?.resumes[0];
  const ready = job.trim().length >= 30;
  const analysis = useMemo(() => (resume && ready ? analyze(resume.content, job) : null), [resume, job, ready]);
  const after = useMemo(() => (result && ready ? analyze(draft, job) : null), [result, draft, job, ready]);

  /** A tailored draft belongs to one set of inputs, so changing them discards it. */
  const changed = <T,>(set: (v: T) => void) => (value: T) => {
    set(value);
    setResult(null);
    setSaved("");
    setLetter("");
  };

  async function tailorNow() {
    if (!resume) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const next = await api<TailorResult>("/api/tailor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: resume.content, jobDescription: job, role, company }),
      });
      setResult(next);
      setDraft(next.content);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  const title = [resume?.title, company.trim()].filter(Boolean).join(" - ").slice(0, LIMITS.title);

  async function saveApplication() {
    if (!role.trim() || !company.trim()) return setError("Add the role and company to save this application.");
    setBusy(true);
    const ok = await run(async () => {
      const store = getStore();
      const tailored = result ? await store.createResume({ title, content: draft.slice(0, LIMITS.resume) }) : resume!;
      await store.createApplication({
        company: company.trim(), role: role.trim(), status: "saved",
        matchScore: (after ?? analysis)!.score, resumeId: tailored.id,
        jobDescription: job.trim(), jobUrl: "", notes: "",
      });
      // Stay on the original resume, not the copy that was just saved.
      setResumeId(resume!.id);
    });
    setBusy(false);
    if (ok) setSaved("Saved to your applications.");
  }

  if (!data) return <><Alert>{error}</Alert>{!error && <p role="status">Loading...</p>}</>;
  if (!resume) {
    return (
      <>
        <PageTitle title="Tailor" />
        <Empty title="Add a resume first"><Link href="/resumes" className="btn-primary">Go to resumes</Link></Empty>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Tailor">
        <button className="btn-ghost" onClick={() => { changed(setJob)(SAMPLE_JOB); setRole(SAMPLE_ROLE); setCompany(SAMPLE_COMPANY); }}>
          Use a sample job
        </button>
      </PageTitle>
      <Alert>{error}</Alert>

      <section className="card grid gap-3 sm:grid-cols-3">
        <label>
          <span className="label">Resume</span>
          <select className="field" value={resume.id} onChange={(e) => changed(setResumeId)(e.target.value)}>
            {data.resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </label>
        <label>
          <span className="label">Role</span>
          <input className="field" maxLength={LIMITS.title} value={role} onChange={(e) => changed(setRole)(e.target.value)} />
        </label>
        <label>
          <span className="label">Company</span>
          <input className="field" maxLength={LIMITS.title} value={company} onChange={(e) => changed(setCompany)(e.target.value)} />
        </label>
        <label className="sm:col-span-3">
          <span className="label">Job description</span>
          <textarea className="field h-44" maxLength={LIMITS.jobDescription} placeholder="Paste the whole job advert here" value={job} onChange={(e) => changed(setJob)(e.target.value)} />
        </label>
      </section>

      {!analysis && <p className="mt-4 text-sm text-slate-500">The match score appears once you paste a job description.</p>}

      {analysis && (
        <section className="card mt-4" aria-label="Match analysis">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ScoreRing score={analysis.score} />
            <div className="w-full flex-1">
              <h2 className="text-xl font-bold">Match score</h2>
              <p className="text-sm text-slate-600">
                Skills {analysis.skillScore ?? "n/a"} &middot; Keywords {analysis.keywordScore ?? "n/a"} &middot; ATS checks {analysis.atsScore}
              </p>
              {analysis.skillScore === null && (
                <p className="mt-1 text-sm text-amber-800">No known skills were found in this job text, so the score leans on keywords.</p>
              )}
              <button className="btn-primary mt-3" onClick={tailorNow} disabled={busy}>
                {busy ? "Working..." : "Tailor my resume"}
              </button>
            </div>
          </div>
          <div className="mt-6 border-t border-rule pt-4">
            <MatchScene resume={resume.content} job={job} />
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Chips title="You show" items={analysis.matchedSkills} tone="bg-emerald-100 text-emerald-800" />
            <Chips title="Missing" items={analysis.missingSkills} tone="bg-rose-100 text-rose-800" />
            <Chips title="Missing nice-to-have" items={analysis.optionalMissing} tone="bg-amber-100 text-amber-800" />
          </div>
          <div className="mt-4">
            <Chips title="Job keywords not on your resume" items={analysis.missingKeywords} tone="bg-slate-100 text-slate-700" />
          </div>
          <ul className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
            {analysis.checks.map((c) => (
              <li key={c.label} className="flex items-start gap-2">
                {c.ok
                  ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Passed" />
                  : <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-label="Failed" />}
                <span>{c.label}{!c.ok && <span className="text-slate-500">: {c.tip}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {result && analysis && after && (
        <section className="card mt-4" aria-label="Tailored resume">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Tailored resume</h2>
            <span className="chip bg-brand-100 text-brand-700">
              {result.engine === "gemini" ? "Written with Gemini" : "Built-in rule-based engine"}
            </span>
          </div>
          {result.notice && <p className="mt-2 text-sm text-amber-800">{result.notice}</p>}
          <ul className="mt-2 list-disc pl-5 text-sm text-slate-600">
            {result.changes.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
          <p className="mt-2 text-sm">
            {after.score === analysis.score
              ? `The score stays at ${after.score}: tailoring improves order and focus, and never adds skills you do not have.`
              : `Score: ${analysis.score} to ${after.score}.`}{" "}
            Check the text and edit it before you send it.
          </p>
          <div className="mt-3 flex gap-2" role="group" aria-label="View">
            <button className="btn-ghost aria-pressed:border-brand-600 aria-pressed:text-brand-700" aria-pressed={!compare} onClick={() => setCompare(false)}>Edit text</button>
            <button className="btn-ghost aria-pressed:border-brand-600 aria-pressed:text-brand-700" aria-pressed={compare} onClick={() => setCompare(true)}>Show changes</button>
          </div>
          {compare ? (
            <>
              <p className="mt-3 flex flex-wrap gap-3 text-xs">
                <span className="bg-emerald-100 px-2 py-1">New line</span>
                <span className="bg-amber-100 px-2 py-1">Moved</span>
              </p>
              <pre aria-label="Changes against your resume" tabIndex={0} className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words border border-rule p-3 font-mono text-xs leading-5">
                {compareLines(resume.content, draft).map((r, i) => (
                  <div key={i} className={r.change === "new" ? "bg-emerald-100" : r.change === "moved" ? "bg-amber-100" : ""}>{r.line || " "}</div>
                ))}
              </pre>
            </>
          ) : (
            <textarea aria-label="Tailored resume text" className="field mt-3 h-96 font-mono text-xs" maxLength={LIMITS.resume} value={draft} onChange={(e) => { setDraft(e.target.value); setSaved(""); }} />
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => downloadPdf(draft, title).catch((e) => setError(errorText(e)))}>
              <Download className="h-4 w-4" aria-hidden /> Download PDF
            </button>
            <button className="btn-ghost" onClick={() => downloadText(draft, fileName(title, "txt"))}>Download TXT</button>
          </div>
        </section>
      )}

      {analysis && (
        <section className="card mt-4" aria-label="Cover letter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Cover letter</h2>
            <button className="btn-ghost" onClick={() => setLetter(coverLetter(resume.content, job, role, company))}>
              {letter ? "Start again" : "Draft a letter"}
            </button>
          </div>
          {letter ? (
            <>
              <p className="mt-2 text-sm text-slate-600">Built from your own bullet points. Replace the bracketed line before sending.</p>
              <textarea aria-label="Cover letter text" className="field mt-3 h-72 text-sm" value={letter} onChange={(e) => setLetter(e.target.value)} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(letter).catch(() => setError("Copy is blocked in this browser."))}>Copy</button>
                <button className="btn-ghost" onClick={() => downloadText(letter, fileName(`cover-letter-${company || "draft"}`, "txt"))}>Download TXT</button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-600">A short first draft using only what is on your resume.</p>
          )}
        </section>
      )}

      {analysis && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-ghost" onClick={saveApplication} disabled={busy || !!saved}>Save to applications</button>
          {saved && <p role="status" className="text-sm text-emerald-700">{saved} <Link className="underline" href="/applications">View</Link></p>}
        </div>
      )}
    </>
  );
}
