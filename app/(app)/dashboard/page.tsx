"use client";
import Link from "next/link";
import { Alert, Empty, PageTitle, STATUS_STYLE, useData } from "@/components/ui";
import { getStore } from "@/lib/client";
import { SAMPLE_COMPANY, SAMPLE_JOB, SAMPLE_RESUME, SAMPLE_ROLE } from "@/lib/sample";
import { STATUSES } from "@/lib/types";

export default function Dashboard() {
  const { data, error, run } = useData();
  if (!data) return <><Alert>{error}</Alert>{!error && <p role="status">Loading...</p>}</>;
  const { resumes, applications } = data;

  const scored = applications.flatMap((a) => (a.matchScore === null ? [] : [a.matchScore]));
  const interviews = applications.filter((a) => a.status === "interview" || a.status === "offer").length;
  const stats = [
    { label: "Resumes", value: resumes.length },
    { label: "Applications", value: applications.length },
    { label: "Average match", value: scored.length ? `${Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)}%` : "-" },
    { label: "Interviews or offers", value: interviews },
  ];

  const loadSample = () =>
    run(async () => {
      const store = getStore();
      const resume = await store.createResume({ title: "Alex Rivera (sample)", content: SAMPLE_RESUME });
      await store.createApplication({
        company: SAMPLE_COMPANY, role: SAMPLE_ROLE, status: "saved", matchScore: null,
        resumeId: resume.id, jobDescription: SAMPLE_JOB, jobUrl: "", notes: "Made-up sample data.",
      });
    });

  return (
    <>
      <PageTitle title="Dashboard">
        <Link href="/tailor" className="btn-primary">Tailor a resume</Link>
      </PageTitle>
      <Alert>{error}</Alert>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="card">
            <p className="text-xs uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold">{s.value}</p>
          </li>
        ))}
      </ul>

      {!resumes.length && !applications.length ? (
        <div className="mt-6">
          <Empty title="Nothing here yet">
            <Link href="/resumes" className="btn-primary">Add your resume</Link>
            <button className="btn-ghost" onClick={loadSample}>Load made-up sample data</button>
          </Empty>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="text-lg font-bold">Pipeline</h2>
            <ul className="mt-3 space-y-2">
              {STATUSES.map((status) => {
                const count = applications.filter((a) => a.status === status).length;
                return (
                  <li key={status} className="flex items-center gap-3 text-sm">
                    <span className="w-20 capitalize">{status}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
                      <span className="block h-full bg-brand-500" style={{ width: `${applications.length ? (count / applications.length) * 100 : 0}%` }} />
                    </span>
                    <span className="w-6 text-right tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="card">
            <h2 className="text-lg font-bold">Recent applications</h2>
            {!applications.length && <p className="mt-3 text-sm text-slate-500">None yet. Save one from the Tailor page.</p>}
            <ul className="mt-3 divide-y divide-slate-100">
              {applications.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 truncate"><strong>{a.role}</strong> at {a.company}</span>
                  <span className={`chip capitalize ${STATUS_STYLE[a.status]}`}>{a.status}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
