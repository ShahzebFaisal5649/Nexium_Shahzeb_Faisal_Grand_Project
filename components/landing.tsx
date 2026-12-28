"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { analyze } from "@/lib/analyze";
import { EXAMPLE_JOB, EXAMPLE_RESUME, exampleData } from "@/lib/example";
import { LIMITS } from "@/lib/types";
import { MatchScene, PipelineScene } from "./scenes";
import { ScoreRing } from "./ui";

export function HeroDemo() {
  const score = analyze(EXAMPLE_RESUME, EXAMPLE_JOB).score;
  return (
    <div className="min-w-0 rounded-md border border-ink-700 bg-ink-800 p-3 sm:p-5">
      <p className="mb-1 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">Example: a full-stack role</span>
        <span className="text-ink-300">Match <strong className="font-display text-2xl text-chalk-400">{score}</strong> / 100</span>
      </p>
      <MatchScene resume={EXAMPLE_RESUME} job={EXAMPLE_JOB} dark />
    </div>
  );
}

export function LandingBoard() {
  const items = useMemo(() => exampleData().applications.map((a) => ({ id: a.id, company: a.company, role: a.role, status: a.status })), []);
  return <div className="mt-6"><PipelineScene items={items} /></div>;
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
      <div className="card flex flex-col items-center text-center lg:mt-6" aria-live="polite">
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
            <p className="text-sm text-muted">Paste both texts to see the score.</p>
            <button type="button" className="btn-ghost mt-4" onClick={() => { setResume(EXAMPLE_RESUME); setJob(EXAMPLE_JOB); }}>
              Fill in an example
            </button>
          </>
        )}
      </div>
    </div>
  );
}
