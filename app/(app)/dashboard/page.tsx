"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { PipelineScene } from "@/components/scenes";
import { CountUp, Empty, PageTitle, ScoreRing, STATUS_STYLE, formatDay, Alert } from "@/components/ui";
import { AddTask, TaskList } from "@/components/TaskList";
import { useWorkspace } from "@/components/Workspace";
import { analyze, atsChecks } from "@/lib/analyze";
import { api } from "@/lib/api-client";
import { notices } from "@/lib/notices";

const WEEK = 7 * 86_400_000;

export default function Dashboard() {
  const { user, data, run, error } = useWorkspace();
  const router = useRouter();
  const { resumes, applications } = data;
  const primary = resumes.find((r) => r.isPrimary) ?? resumes.find((r) => r.kind === "base");

  const scored = applications.flatMap((a) => (a.matchScore === null ? [] : [a.matchScore]));
  const stats = [
    { label: "Applications", value: applications.length, href: "/applications" },
    { label: "Interviews and offers", value: applications.filter((a) => a.status === "interview" || a.status === "offer").length, href: "/applications" },
    { label: "Average match", value: scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null, href: "/tailor" },
    { label: "Resumes and versions", value: resumes.length, href: "/resumes" },
  ];

  const items = useMemo(() => applications.map((a) => ({ id: a.id, company: a.company, role: a.role, status: a.status })), [applications]);

  /** Skills that live jobs keep asking for and the main resume does not show. */
  const gaps = useMemo(() => {
    if (!primary) return { jobs: 0, list: [] as [string, number][] };
    const live = applications.filter((a) => a.status !== "rejected" && a.jobDescription);
    const counts = new Map<string, number>();
    for (const a of live) {
      const result = analyze(primary.content, a.jobDescription);
      for (const skill of [...result.missingSkills, ...result.optionalMissing]) counts.set(skill, (counts.get(skill) ?? 0) + 1);
    }
    return { jobs: live.length, list: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6) };
  }, [primary, applications]);

  const weeks = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: 8 }, (_, i) => {
      const end = now - (7 - i) * WEEK;
      const start = end - WEEK;
      const count = applications.filter((a) => {
        if (!a.appliedOn) return false;
        const t = new Date(`${a.appliedOn}T00:00:00`).getTime();
        return t > start && t <= end;
      }).length;
      return { count, label: new Date(end).toLocaleDateString(undefined, { day: "numeric", month: "short" }) };
    });
  }, [applications]);
  const most = Math.max(1, ...weeks.map((w) => w.count));
  const due = notices(applications);
  const openTasks = data.tasks.filter((t) => !t.done);
  const checks = primary ? atsChecks(primary.content) : [];
  const health = checks.length ? Math.round((checks.filter((c) => c.ok).length / checks.length) * 100) : 0;
  const empty = !resumes.length && !applications.length;

  return (
    <>
      <PageTitle title={`Hello, ${user.name.split(" ")[0]}`} intro={user.headline || "Here is where your search stands."}>
        <Link href="/tailor" className="btn-primary">Tailor a resume</Link>
      </PageTitle>
      <Alert>{error}</Alert>

      {empty ? (
        <Empty title="Start with your resume" text="Add it once. Every score, tailored version and letter is built from it.">
          <Link href="/resumes?new=1" className="btn-primary">Add your resume</Link>
          <button type="button" className="btn-ghost" onClick={() => run(() => api("data/example", "POST"))}>Add example data</button>
        </Empty>
      ) : (
        <div className="space-y-5">
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s, i) => (
              <li key={s.label} className="rise" style={{ animationDelay: `${i * 60}ms` }}>
                <Link href={s.href} className="card lift block h-full">
                  <p className="eyebrow">{s.label}</p>
                  <p className="mt-2 font-display text-4xl font-bold">{s.value === null ? "-" : <CountUp value={s.value} />}</p>
                </Link>
              </li>
            ))}
          </ul>

          <section className="stage border border-rule bg-card shadow-sheet" aria-label="Pipeline">
            <div className="flex items-baseline justify-between gap-3 px-5 py-3">
              <h2 className="text-2xl">Your pipeline</h2>
              <Link href="/applications" className="link text-sm">Open the board</Link>
            </div>
            {applications.length ? (
              <PipelineScene items={items} onOpen={(id) => router.push(`/applications/${id}`)} />
            ) : (
              <p className="py-10 text-center text-sm text-muted">No applications yet. Save one from the Tailor page and it lands here.</p>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card">
              <h2 className="text-2xl">Coming up</h2>
              {!due.length && <p className="mt-3 text-sm text-muted">Nothing due. Add follow-up dates and interview times to your applications.</p>}
              <ul className="mt-2 divide-y divide-rule">
                {due.slice(0, 5).map((n) => (
                  <li key={n.id}>
                    <Link href={`/applications/${n.applicationId}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-brand-50">
                      <span className="min-w-0 truncate font-semibold">{n.title}</span>
                      <span className="shrink-0 text-muted">{n.detail}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-2xl">Next tasks</h2>
                <Link href="/planner" className="link text-sm">Planner</Link>
              </div>
              {openTasks.length ? <div className="mt-1"><TaskList tasks={openTasks.slice(0, 4)} showJob /></div> : <p className="mt-3 text-sm text-muted">No open tasks.</p>}
              <div className="mt-3"><AddTask /></div>
            </section>

            <section className="card">
              <h2 className="text-2xl">Applications sent, last 8 weeks</h2>
              <ul className="mt-5 flex h-36 items-end gap-2" aria-label="Applications per week">
                {weeks.map((w, i) => (
                  <li key={i} className="flex h-full flex-1 flex-col justify-end text-center">
                    <span className="text-xs font-semibold tabular-nums">{w.count || ""}</span>
                    <span
                      className="grow-y mt-1 block rounded-t-md bg-brand-600"
                      style={{ height: `${Math.max(2, (w.count / most) * 80)}%`, animationDelay: `${i * 50}ms` }}
                    />
                    <span className="sr-only">week ending {w.label}: {w.count}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex justify-between text-xs text-muted" aria-hidden><span>{weeks[0]!.label}</span><span>Today</span></p>
            </section>

            <section className="card">
              <h2 className="text-2xl">Skills your jobs ask for</h2>
              <p className="text-sm text-muted">{primary ? `Missing from "${primary.title}".` : "Add a resume to see your gaps."}</p>
              {primary && !gaps.list.length && (
                <p className="mt-3 text-sm">{gaps.jobs ? "Your resume covers every listed skill." : "Save jobs with their descriptions to see this."}</p>
              )}
              <ul className="mt-3 space-y-2">
                {gaps.list.map(([skill, n]) => (
                  <li key={skill} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3 text-sm">
                    <span className="truncate font-semibold">{skill}</span>
                    <span className="h-2 overflow-hidden rounded bg-sunk">
                      <span className="grow-x block h-full bg-brick-600" style={{ width: `${(n / gaps.jobs) * 100}%` }} />
                    </span>
                    <span className="text-xs text-muted">{n} of {gaps.jobs}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card">
              <h2 className="text-2xl">Resume health</h2>
              {primary ? (
                <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
                  <ScoreRing score={health} size="h-28 w-28" />
                  <div className="min-w-0 flex-1 text-sm">
                    <Link href={`/resumes/${primary.id}`} className="link">{primary.title}</Link>
                    <ul className="mt-2 space-y-1">
                      {checks.filter((c) => !c.ok).map((c) => <li key={c.label}>{c.tip}</li>)}
                      {checks.every((c) => c.ok) && <li>All basic screening checks pass.</li>}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted">No resume yet.</p>
              )}
            </section>

          {!!applications.length && (
            <section className="card">
              <h2 className="text-2xl">Recently updated</h2>
              <ul className="mt-2 divide-y divide-rule">
                {applications.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link href={`/applications/${a.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:bg-brand-50">
                      <span className="min-w-0"><strong>{a.role}</strong> at {a.company}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-xs text-muted">{formatDay(a.updatedAt)}</span>
                        <span className={`chip capitalize ${STATUS_STYLE[a.status]}`}>{a.status}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          </div>

        </div>
      )}
    </>
  );
}
