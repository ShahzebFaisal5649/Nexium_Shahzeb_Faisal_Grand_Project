import Link from "next/link";
import MatchScene from "@/components/LazyMatchScene";
import { analyze } from "@/lib/analyze";
import { supabaseConfig } from "@/lib/config";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/sample";

const FEATURES = [
  ["Match score", "See which skills the job asks for, which you show, and which are missing."],
  ["Nothing invented", "Tailoring only reorders and rewords what is already on your resume, and shows every changed line."],
  ["ATS-friendly PDF", "Single column, real selectable text and standard section headings."],
  ["Cover letter draft", "Started from your own bullet points, for you to finish in your own words."],
  ["Application tracker", "Each job with its score, status and notes. Export it to CSV."],
] as const;

export default function Home() {
  const demo = supabaseConfig() === null;
  const sample = analyze(SAMPLE_RESUME, SAMPLE_JOB);
  return (
    <main className="mx-auto max-w-6xl px-5 py-6 sm:py-8">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink pb-4">
        <span className="font-display text-xl font-bold text-brand-700">Resume Tailor</span>
        <span className="text-sm text-slate-600">{demo ? "Demo mode: no account, data stays in this browser" : "Free to use"}</span>
      </header>

      <section className="mt-8 grid items-center gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
        <div>
          <h1 className="text-4xl leading-[1.1] sm:text-5xl">Tailor your resume to the job, honestly.</h1>
          <p className="mt-5 max-w-md text-lg text-slate-700">
            Paste a job description, get a match score with the missing skills, and export a clean PDF.
          </p>
          <Link href={demo ? "/dashboard" : "/signin"} className="btn-primary mt-7 px-6 py-3 text-base">
            {demo ? "Try the demo" : "Sign in to start"}
          </Link>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold text-brand-700">
            Made-up example: match score {sample.score} out of 100
          </p>
          <MatchScene resume={SAMPLE_RESUME} job={SAMPLE_JOB} />
        </div>
      </section>

      <dl className="mt-14 border-t border-ink">
        {FEATURES.map(([title, text]) => (
          <div key={title} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[16rem_1fr]">
            <dt className="font-display text-lg font-bold">{title}</dt>
            <dd className="text-slate-700">{text}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
