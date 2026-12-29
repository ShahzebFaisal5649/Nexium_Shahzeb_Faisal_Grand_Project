"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { analyze } from "@/lib/analyze";
import { EXAMPLE_JOB, EXAMPLE_RESUME, exampleData } from "@/lib/example";
import { LIMITS } from "@/lib/types";
import { DeskScene, MatchScene, PipelineScene } from "./scenes";
import { CountUp, ScoreRing } from "./ui";

export function HeroDesk() {
  const result = analyze(EXAMPLE_RESUME, EXAMPLE_JOB);
  return (
    <figure className="relative min-w-0">
      <div className="stage border border-rule bg-[#4f3848] shadow-lift">
        <DeskScene resume={EXAMPLE_RESUME} job={EXAMPLE_JOB} />
      </div>
      <figcaption className="relative mx-3 -mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-rule bg-card px-4 py-3 text-sm shadow-lift sm:mx-8">
        <span className="font-display text-3xl text-brand-700"><CountUp value={result.score} /><span className="text-base text-muted"> / 100</span></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Example match for a full-stack role</span>
          <span className="text-muted">{result.matchedSkills.length} skills found on the page, {result.missingSkills.length} required ones missing</span>
        </span>
      </figcaption>
    </figure>
  );
}

export function LandingThreads() {
  return (
    <div className="card">
      <MatchScene resume={EXAMPLE_RESUME} job={EXAMPLE_JOB} />
    </div>
  );
}

export function LandingBoard() {
  const items = useMemo(() => exampleData().applications.map((a) => ({ id: a.id, company: a.company, role: a.role, status: a.status })), []);
  return <div className="stage mt-8 border border-rule bg-card shadow-lift"><PipelineScene items={items} /></div>;
}

export function ScoreChecker() {
  const [resume, setResume] = useState("");
  const [job, setJob] = useState("");
  const ready = resume.trim().length >= 30 && job.trim().length >= 30;
  const result = useMemo(() => (ready ? analyze(resume, job) : null), [resume, job, ready]);
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_1fr_18rem]">
      <label className="block">
        <span className="label">Your resume text</span>
        <textarea className="field h-64" maxLength={LIMITS.resume} value={resume} onChange={(e) => setResume(e.target.value)} placeholder="Paste your resume here" />
      </label>
      <label className="block">
        <span className="label">The job advert</span>
        <textarea className="field h-64" maxLength={LIMITS.jobDescription} value={job} onChange={(e) => setJob(e.target.value)} placeholder="Paste the job description here" />
      </label>
      <div className="card flex flex-col items-center justify-center text-center lg:mt-6" aria-live="polite">
        {result ? (
          <>
            <ScoreRing score={result.score} />
            <p className="mt-3 text-sm">
              <strong>{result.matchedSkills.length}</strong> skills matched, <strong>{result.missingSkills.length}</strong> required missing
            </p>
            {!!result.missingSkills.length && <p className="mt-1 text-sm text-brick-800">{result.missingSkills.slice(0, 6).join(", ")}</p>}
            <Link href="/signin?new=1" className="btn-primary mt-4">Tailor it in an account</Link>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Paste both texts, at least a few lines each, to see the score.</p>
            <button type="button" className="btn-ghost mt-4" onClick={() => { setResume(EXAMPLE_RESUME); setJob(EXAMPLE_JOB); }}>
              Fill in an example
            </button>
          </>
        )}
      </div>
    </div>
  );
}
