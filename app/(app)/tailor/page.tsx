"use client";
import { Check, Download, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MatchScene } from "@/components/scenes";
import { Alert, Empty, PageTitle, ScoreRing, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { analyze } from "@/lib/analyze";
import { addBullet, suggestBullets } from "@/lib/coach";
import { api, errorText } from "@/lib/api-client";
import { TONES, coverLetter, type Tone } from "@/lib/cover-letter";
import { compareLines } from "@/lib/diff";
import { downloadPdf, downloadText, fileName } from "@/lib/download";
import { EXAMPLE_COMPANY, EXAMPLE_JOB, EXAMPLE_ROLE } from "@/lib/example";
import type { TailorResult } from "@/lib/tailor-local";
import { LIMITS, type Application, type Letter, type Resume } from "@/lib/types";

const Chips = ({ title, items, tone }: { title: string; items: string[]; tone: string }) => (
  <div>
    <h3 className="text-sm font-bold">{title} ({items.length})</h3>
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {items.map((s) => <li key={s} className={`chip ${tone}`}>{s}</li>)}
      {!items.length && <li className="text-sm text-muted">None</li>}
    </ul>
  </div>
);

export default function Tailor() {
  const { data, error, setError, run } = useWorkspace();
  const { toast } = useFeedback();
  const [resumeId, setResumeId] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [job, setJob] = useState("");
  const [result, setResult] = useState<TailorResult | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [compare, setCompare] = useState(true);
  const [tone, setTone] = useState<Tone>("standard");
  const [letter, setLetter] = useState("");

  // Arriving from a resume or an application fills in what is already known.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const application = data.applications.find((a) => a.id === query.get("application"));
    const fromResume = query.get("resume") ?? application?.resumeId;
    if (fromResume) setResumeId(fromResume);
    if (application) {
      setApplicationId(application.id);
      setRole(application.role);
      setCompany(application.company);
      setJob(application.jobDescription);
    }
    // Only on arrival: later refreshes must not overwrite what is being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bases = data.resumes.filter((r) => r.kind === "base");
  const resume = data.resumes.find((r) => r.id === resumeId) ?? data.resumes.find((r) => r.isPrimary) ?? bases[0] ?? data.resumes[0];
  const application = data.applications.find((a) => a.id === applicationId);
  const ready = job.trim().length >= 30;
  const analysis = useMemo(() => (resume && ready ? analyze(resume.content, job) : null), [resume, job, ready]);
  const after = useMemo(() => (result && ready ? analyze(draft, job) : null), [result, draft, job, ready]);
  // The 3D view is rebuilt from scratch, so it waits until typing pauses.
  const [scene, setScene] = useState({ resume: "", job: "" });
  const sceneResume = resume?.content ?? "";
  useEffect(() => {
    const timer = setTimeout(() => setScene({ resume: sceneResume, job }), 600);
    return () => clearTimeout(timer);
  }, [sceneResume, job]);

  /** A tailored draft belongs to one set of inputs, so changing them discards it. */
  const changed = <T,>(set: (v: T) => void) => (value: T) => {
    set(value);
    setResult(null);
    setSaved(false);
    setLetter("");
  };

  async function tailorNow() {
    if (!resume) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const next = await api<TailorResult>("tailor", "POST", { resume: resume.content, jobDescription: job, role, company });
      setResult(next);
      setDraft(next.content);
      setTimeout(() => document.getElementById("tailored")?.scrollIntoView({ block: "start" }), 50);
    } catch (e) {
      setError(errorText(e));
    }
    setBusy(false);
  }

  // Saved achievements that answer this advert and are not on the page yet. The person decides what goes in.
  const offers = result ? suggestBullets(data.bullets, draft, job) : [];

  const title = [company.trim(), role.trim() || resume?.title].filter(Boolean).join(" - ").slice(0, LIMITS.title);

  /** Saves the tailored text as its own version of the base resume. */
  const saveVersion = () =>
    api<Resume>("resumes", "POST", {
      title,
      content: draft.slice(0, LIMITS.resume),
      kind: "tailored",
      baseId: resume!.kind === "base" ? resume!.id : resume!.baseId,
      template: resume!.template,
      role: role.trim(),
      company: company.trim(),
      jobDescription: job.trim(),
      scoreBefore: analysis!.score,
      scoreAfter: after!.score,
    });

  async function keepVersion() {
    setBusy(true);
    const made = await run(saveVersion);
    setBusy(false);
    if (made) {
      setSaved(true);
      // Stay on the original, not the copy that was just saved.
      setResumeId(resume!.id);
      toast("Tailored version saved.", `/resumes/${made.id}`);
    }
  }

  async function saveApplication() {
    if (!role.trim() || !company.trim()) return setError("Add the role and company to save this application.");
    setBusy(true);
    const made = await run(async () => {
      const version = result && !saved ? await saveVersion() : null;
      const fields = {
        company: company.trim(),
        role: role.trim(),
        jobDescription: job.trim(),
        matchScore: (after ?? analysis)!.score,
        resumeId: version?.id ?? resume!.id,
      };
      return application
        ? api<Application>(`applications/${application.id}`, "PATCH", fields)
        : api<Application>("applications", "POST", fields);
    });
    setBusy(false);
    if (made) {
      setApplicationId(made.id);
      setResumeId(resume!.id);
      if (result) setSaved(true);
      toast(application ? "Application updated." : "Saved to your applications.", `/applications/${made.id}`);
    }
  }

  async function saveLetter() {
    const made = await run(() =>
      api<Letter>("letters", "POST", {
        title: `Cover letter, ${company.trim() || role.trim() || "draft"}`.slice(0, LIMITS.title),
        content: letter.slice(0, LIMITS.letter),
        applicationId: application?.id ?? null,
      }),
    );
    if (made) toast("Letter saved.", `/letters?open=${made.id}`);
  }

  if (!resume) {
    return (
      <>
        <PageTitle title="Tailor" intro="Match a resume to one job." />
        <Empty title="Add a resume first" text="Tailoring starts from a resume you have written or uploaded.">
          <Link href="/resumes?new=1" className="btn-primary">Add your resume</Link>
        </Empty>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Tailor" intro="Paste the advert, see the gap, then cut a version that leads with what matters.">
        <button type="button" className="btn-ghost" onClick={() => { changed(setJob)(EXAMPLE_JOB); setRole(EXAMPLE_ROLE); setCompany(EXAMPLE_COMPANY); setApplicationId(""); }}>
          Try an example job
        </button>
      </PageTitle>
      <Alert>{error}</Alert>
      <ol className="mb-4 flex gap-2 text-xs font-semibold" aria-label="Progress">
        {(["Advert", "Match", "Tailored draft"] as const).map((step, i) => {
          const reached = [true, !!analysis, !!result][i];
          return <li key={step} className={`flex-1 border-t-4 pt-1.5 transition-colors ${reached ? "border-brand-600 text-ink" : "border-rule text-muted"}`}>{step}</li>;
        })}
      </ol>

      <section className="card grid gap-3 sm:grid-cols-3">
        <label>
          <span className="label">Resume</span>
          <select className="field" value={resume.id} onChange={(e) => changed(setResumeId)(e.target.value)}>
            {data.resumes.map((r) => <option key={r.id} value={r.id}>{r.title}{r.kind === "tailored" ? " (tailored)" : ""}</option>)}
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
        {application && <p className="text-sm text-muted sm:col-span-3">Working on your application to {application.company}.</p>}
      </section>

      {!analysis && <p className="mt-4 text-sm text-muted">The match score appears once you paste a job description.</p>}

      {analysis && (
        <section className="card rise mt-5" aria-label="Match analysis">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ScoreRing score={analysis.score} />
            <div className="w-full min-w-0 flex-1">
              <h2 className="text-3xl">Match score</h2>
              <dl className="mt-2 grid max-w-md gap-1.5 text-sm">
                {([["Skills", analysis.skillScore], ["Keywords", analysis.keywordScore], ["Screening checks", analysis.atsScore]] as const).map(([name, value]) => (
                  <div key={name} className="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-2">
                    <dt className="text-muted">{name}</dt>
                    <dd className="h-2 overflow-hidden rounded bg-sunk"><span key={value} className="grow-x block h-full bg-ink" style={{ width: `${value ?? 0}%` }} /></dd>
                    <dd className="text-right tabular-nums">{value ?? "n/a"}</dd>
                  </div>
                ))}
              </dl>
              {analysis.skillScore === null && <p className="mt-2 text-sm text-chalk-800">No known skills were found in this job text, so the score leans on keywords.</p>}
              <button type="button" className="btn-primary mt-4" onClick={tailorNow} disabled={busy}>
                {busy ? "Working..." : "Tailor my resume"}
              </button>
            </div>
          </div>
          <div className="mt-6">
            {scene.job && <MatchScene resume={scene.resume} job={scene.job} />}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Chips title="You show" items={analysis.matchedSkills} tone="bg-good-100 text-good-700" />
            <Chips title="Missing" items={analysis.missingSkills} tone="bg-brick-100 text-brick-800" />
            <Chips title="Missing nice-to-have" items={analysis.optionalMissing} tone="bg-chalk-100 text-chalk-800" />
          </div>
          <div className="mt-4">
            <Chips title="Job keywords not on your resume" items={analysis.missingKeywords} tone="bg-sunk text-muted" />
          </div>
          <ul className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
            {analysis.checks.map((c) => (
              <li key={c.label} className="flex items-start gap-2">
                {c.ok
                  ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-good-500" aria-label="Passed" />
                  : <X className="mt-0.5 h-4 w-4 shrink-0 text-brick-600" aria-label="Failed" />}
                <span>{c.label}{!c.ok && <span className="text-muted">: {c.tip}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {result && analysis && after && (
        <section id="tailored" className="card rise mt-5 scroll-mt-16" aria-label="Tailored resume">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-3xl">Tailored resume</h2>
            <span className="chip bg-brand-100 text-brand-700">{result.engine === "gemini" ? "Written with Gemini" : "Built-in rule-based engine"}</span>
          </div>
          {result.notice && <p className="mt-2 text-sm text-chalk-800">{result.notice}</p>}
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {result.changes.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
          <p className="mt-2 text-sm">
            {after.score === analysis.score
              ? `The score stays at ${after.score}: tailoring improves order and focus, and does not add skills you lack.`
              : `Score: ${analysis.score} to ${after.score}.`}{" "}
            Read it and edit it before you send it.
          </p>
          {!!offers.length && (
            <div className="pop mt-4 rounded-xl border border-brand-600/30 bg-brand-50 p-4">
              <h3 className="text-lg">From your achievements</h3>
              <p className="text-xs text-muted">These mention skills the advert asks for. Add only what is true for this application.</p>
              <ul className="mt-2 space-y-2">
                {offers.map(({ item, skills }) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-card p-3 text-sm sm:flex-nowrap">
                    <span className="min-w-0 flex-1">{item.text}<span className="block text-xs text-brand-700">{skills.join(", ")}</span></span>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => { setDraft(addBullet(draft, item.text)); setSaved(false); }}>Add to draft</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="seg mt-3" role="group" aria-label="View">
            <button type="button" aria-pressed={compare} onClick={() => setCompare(true)}>Show changes</button>
            <button type="button" aria-pressed={!compare} onClick={() => setCompare(false)}>Edit text</button>
          </div>
          {compare ? (
            <>
              <p className="mt-3 flex flex-wrap gap-3 text-xs">
                <span className="rounded bg-good-100 px-2 py-1">New line</span>
                <span className="rounded bg-chalk-100 px-2 py-1">Moved</span>
              </p>
              <pre aria-label="Changes against your resume" tabIndex={0} className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded border border-rule bg-white p-3 font-mono text-xs leading-5">
                {compareLines(resume.content, draft).map((r, i) => (
                  <div key={i} className={r.change === "new" ? "bg-good-100" : r.change === "moved" ? "bg-chalk-100" : ""}>{r.line || " "}</div>
                ))}
              </pre>
            </>
          ) : (
            <textarea aria-label="Tailored resume text" className="field mt-3 h-96 font-mono text-xs" maxLength={LIMITS.resume} value={draft} onChange={(e) => { setDraft(e.target.value); setSaved(false); }} />
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={keepVersion} disabled={busy || saved}>{saved ? "Version saved" : "Save this version"}</button>
            <button type="button" className="btn-ghost" onClick={() => downloadPdf(draft, title, resume.template).catch((e) => setError(errorText(e)))}>
              <Download className="h-4 w-4" aria-hidden /> Download PDF
            </button>
            <button type="button" className="btn-ghost" onClick={() => downloadText(draft, fileName(title, "txt"))}>Download TXT</button>
          </div>
        </section>
      )}

      {analysis && (
        <section className="card mt-5" aria-label="Cover letter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-3xl">Cover letter</h2>
            <div className="flex flex-wrap gap-2">
              <select aria-label="Tone" className="field w-auto capitalize" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
                {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <button type="button" className="btn-ghost" onClick={() => setLetter(coverLetter(resume.content, job, role, company, tone))}>
                {letter ? "Start again" : "Draft a letter"}
              </button>
            </div>
          </div>
          {letter ? (
            <>
              <p className="mt-2 text-sm text-muted">Built from your own bullet points. Replace the bracketed line before sending.</p>
              <textarea aria-label="Cover letter text" className="field mt-3 h-72 text-sm" maxLength={LIMITS.letter} value={letter} onChange={(e) => setLetter(e.target.value)} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={saveLetter}>Save letter</button>
                <button type="button" className="btn-ghost" onClick={() => navigator.clipboard.writeText(letter).then(() => toast("Copied."), () => setError("Copy is blocked in this browser."))}>Copy</button>
                <button type="button" className="btn-ghost" onClick={() => downloadPdf(letter, `Cover letter ${company}`, "letter")}>Download PDF</button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">A first draft using only what is on your resume.</p>
          )}
        </section>
      )}

      {analysis && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-accent" onClick={saveApplication} disabled={busy}>
            {application ? "Update this application" : "Save to applications"}
          </button>
          {application && <Link className="link text-sm" href={`/applications/${application.id}`}>Open the application</Link>}
        </div>
      )}
    </>
  );
}
