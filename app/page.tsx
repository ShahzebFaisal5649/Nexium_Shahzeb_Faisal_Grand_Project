import Link from "next/link";
import { ArrowRight, FileDown, KanbanSquare, ShieldCheck, Target } from "lucide-react";
import { supabaseConfig } from "@/lib/config";

const FEATURES = [
  { icon: Target, title: "Match score", text: "See which skills the job asks for, which you show, and which are missing." },
  { icon: ShieldCheck, title: "Nothing invented", text: "Tailoring only reorders and rewords what is already on your resume." },
  { icon: FileDown, title: "ATS-friendly PDF", text: "Single column, real selectable text and standard section headings." },
  { icon: KanbanSquare, title: "Application tracker", text: "Keep each job, its score and its status in one place." },
];

export default function Home() {
  const demo = supabaseConfig() === null;
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:py-20">
      <p className="chip bg-brand-100 text-brand-700">
        {demo ? "Local demo mode: no account, data stays in this browser" : "Free to use"}
      </p>
      <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
        Tailor your resume to the job, honestly.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-slate-600">
        Paste a job description, get a match score with the missing skills, and export a clean PDF.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={demo ? "/dashboard" : "/signin"} className="btn-primary px-6 py-3 text-base">
          {demo ? "Try the demo" : "Sign in to start"} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <ul className="mt-14 grid gap-4 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="card">
            <Icon className="h-6 w-6 text-brand-600" aria-hidden />
            <h2 className="mt-3 text-xl font-bold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
