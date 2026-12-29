"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, CountUp, Empty, PageTitle, ScoreRing, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { analyze } from "@/lib/analyze";
import { api, errorText } from "@/lib/api-client";
import { funnel, sentThisWeek } from "@/lib/insights";
import { localDay } from "@/lib/notices";
import type { HistoryEvent, User } from "@/lib/types";

export default function Insights() {
  const { user, data, setUser, run, error, setError } = useWorkspace();
  const { toast } = useFeedback();
  const [history, setHistory] = useState<HistoryEvent[] | null>(null);
  const [resumeId, setResumeId] = useState("");
  const resume = data.resumes.find((r) => r.id === resumeId) ?? data.resumes.find((r) => r.isPrimary) ?? data.resumes[0];

  useEffect(() => {
    api<HistoryEvent[]>("history").then(setHistory).catch((e) => setError(errorText(e)));
  }, [data.applications, setError]);

  const stats = funnel(data.applications, history ?? []);
  const sent = sentThisWeek(data.applications, localDay());
  const saved = resume
    ? data.applications
        .filter((a) => a.status === "saved" && a.jobDescription.trim().length >= 30)
        .map((a) => ({ a, result: analyze(resume.content, a.jobDescription) }))
        .sort((x, y) => y.result.score - x.result.score)
    : [];
  const share = (n: number) => (stats.applied ? Math.round((n / stats.applied) * 100) : 0);
  const stages = [
    ["Sent", stats.applied, "bg-brand-600"],
    ["Reached an interview", stats.interview, "bg-chalk-500"],
    ["Reached an offer", stats.offer, "bg-good-500"],
    ["Turned down", stats.rejected, "bg-brick-600"],
  ] as const;

  async function setGoal(value: number) {
    const goal = Math.min(50, Math.max(1, value));
    const result = await run(() => api<{ user: User }>("me", "PATCH", { weeklyGoal: goal }));
    if (result) {
      setUser(result.user);
      toast(`Weekly goal set to ${goal}.`);
    }
  }

  if (!data.applications.length) {
    return (
      <>
        <PageTitle title="Insights" intro="What your own applications show." />
        <Alert>{error}</Alert>
        <Empty title="Nothing to measure yet" text="Add applications and move them through the stages. The figures here come only from them.">
          <Link href="/applications?add=1" className="btn-primary">Add an application</Link>
        </Empty>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Insights" intro="Worked out from your own applications. Small numbers can swing a lot." />
      <Alert>{error}</Alert>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card min-w-0" aria-label="How far applications get">
          <h2 className="text-2xl">How far they get</h2>
          {!history && <div className="skeleton mt-4 h-40" />}
          {history && !stats.applied && <p className="mt-3 text-sm text-muted">Nothing has been sent yet. Move an application to Applied to start.</p>}
          {history && !!stats.applied && (
            <ul className="mt-4 space-y-3">
              {stages.map(([name, count, color]) => (
                <li key={name}>
                  <p className="flex justify-between text-sm"><span>{name}</span><span className="tabular-nums text-muted">{count} ({share(count)}%)</span></p>
                  <span className="mt-1 block h-3 overflow-hidden rounded-full bg-sunk"><span className={`grow-x block h-full rounded-full ${color}`} style={{ width: `${share(count)}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card min-w-0" aria-label="Weekly goal">
          <h2 className="text-2xl">This week</h2>
          <div className="mt-4 flex flex-wrap items-center gap-6">
            <p className="font-display text-6xl"><CountUp value={sent} /><span className="text-2xl text-muted"> of {user.weeklyGoal}</span></p>
            <div className="flex items-center gap-2">
              <button type="button" className="btn-ghost btn-sm" aria-label="Lower the weekly goal" disabled={user.weeklyGoal <= 1} onClick={() => setGoal(user.weeklyGoal - 1)}>-</button>
              <span className="text-sm text-muted">weekly goal</span>
              <button type="button" className="btn-ghost btn-sm" aria-label="Raise the weekly goal" disabled={user.weeklyGoal >= 50} onClick={() => setGoal(user.weeklyGoal + 1)}>+</button>
            </div>
          </div>
          <ol className="mt-4 flex flex-wrap gap-1.5" aria-label={`${sent} of ${user.weeklyGoal} sent`}>
            {Array.from({ length: user.weeklyGoal }, (_, i) => (
              <li key={i} className={`h-8 w-6 rounded-sm border transition ${i < sent ? "border-brand-700 bg-brand-600" : "border-rule bg-sunk"}`} />
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">Counts applications with an applied date since Monday.</p>
        </section>

        <section className="card min-w-0" aria-label="Replies">
          <h2 className="text-2xl">Replies</h2>
          <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
            {([
              ["Days to an interview", stats.daysToInterview],
              ["Match, got interview", stats.averageScore.interviewed],
              ["Match, the rest", stats.averageScore.other],
            ] as const).map(([name, value]) => (
              <div key={name} className="rounded-lg bg-sunk p-3">
                <dd className="font-display text-3xl">{value === null ? "-" : <CountUp value={value} />}</dd>
                <dt className="mt-1 text-xs text-muted">{name}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">A dash means there is not enough history yet.</p>
        </section>

        <section className="card min-w-0" aria-label="Saved jobs ranked by fit">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl">Which to send next</h2>
            {resume && (
              <select className="field w-auto max-w-[16rem]" aria-label="Compare with resume" value={resume.id} onChange={(e) => setResumeId(e.target.value)}>
                {data.resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            )}
          </div>
          {!resume && <p className="mt-3 text-sm text-muted">Add a resume to rank your saved jobs.</p>}
          {resume && !saved.length && <p className="mt-3 text-sm text-muted">Jobs in the Saved stage with a description are ranked here.</p>}
          <ol className="mt-3 divide-y divide-rule">
            {saved.slice(0, 6).map(({ a, result }) => (
              <li key={a.id} className="flex items-center gap-4 py-3">
                <ScoreRing score={result.score} size="h-14 w-14" />
                <div className="min-w-0 flex-1 text-sm">
                  <Link href={`/applications/${a.id}`} className="font-semibold hover:underline">{a.role} at {a.company}</Link>
                  <p className="truncate text-muted">{result.missingSkills.length ? `Missing ${result.missingSkills.join(", ")}` : "No required skill missing"}</p>
                </div>
                <Link href={`/tailor?application=${a.id}`} className="btn-ghost btn-sm">Tailor</Link>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
