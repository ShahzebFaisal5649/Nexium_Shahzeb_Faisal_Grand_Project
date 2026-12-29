"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useState } from "react";
import { Alert, Empty, PageTitle, STATUS_STYLE, formatDay, useFeedback } from "@/components/ui";
import { FollowUp } from "@/components/FollowUp";
import { OfferForm } from "@/components/OfferForm";
import { AddTask, TaskList } from "@/components/TaskList";
import { useWorkspace } from "@/components/Workspace";
import { analyze } from "@/lib/analyze";
import { api, errorText } from "@/lib/api-client";
import { localDay } from "@/lib/notices";
import { prepQuestions } from "@/lib/prep";
import { LIMITS, STATUSES, type Application, type ApplicationEvent, type Status } from "@/lib/types";
import { safeUrl } from "@/lib/url";

/** datetime-local wants local time without a zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function Details({ application }: { application: Application }) {
  const { data, run, setError } = useWorkspace();
  const { toast } = useFeedback();
  const [form, setForm] = useState(() => ({
    company: application.company,
    role: application.role,
    location: application.location,
    salary: application.salary,
    contact: application.contact,
    jobUrl: application.jobUrl,
    resumeId: application.resumeId ?? "",
    appliedOn: application.appliedOn ?? "",
    followUpOn: application.followUpOn ?? "",
    interviewAt: toLocalInput(application.interviewAt),
    notes: application.notes,
    jobDescription: application.jobDescription,
  }));
  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (form.jobUrl && !safeUrl(form.jobUrl)) return setError("The link must start with http:// or https://.");
    const resume = data.resumes.find((r) => r.id === form.resumeId);
    const ok = await run(() =>
      api(`applications/${application.id}`, "PATCH", {
        ...form,
        resumeId: form.resumeId || null,
        appliedOn: form.appliedOn || null,
        followUpOn: form.followUpOn || null,
        interviewAt: form.interviewAt ? new Date(form.interviewAt).toISOString() : null,
        ...(resume && form.jobDescription.trim().length >= 30 && { matchScore: analyze(resume.content, form.jobDescription).score }),
      }),
    );
    if (ok) toast("Saved.");
  }

  return (
    <form onSubmit={save} className="card grid gap-3 sm:grid-cols-2">
      <label><span className="label">Company</span><input className="field" required maxLength={LIMITS.title} {...bind("company")} /></label>
      <label><span className="label">Role</span><input className="field" required maxLength={LIMITS.title} {...bind("role")} /></label>
      <label><span className="label">Location</span><input className="field" maxLength={LIMITS.title} {...bind("location")} /></label>
      <label><span className="label">Salary</span><input className="field" maxLength={LIMITS.title} {...bind("salary")} /></label>
      <label><span className="label">Contact person</span><input className="field" maxLength={LIMITS.title} {...bind("contact")} /></label>
      <label><span className="label">Job link</span><input type="url" className="field" maxLength={LIMITS.url} {...bind("jobUrl")} /></label>
      <label><span className="label">Applied on</span><input type="date" className="field" {...bind("appliedOn")} /></label>
      <label><span className="label">Follow up on</span><input type="date" className="field" {...bind("followUpOn")} /></label>
      <label><span className="label">Interview</span><input type="datetime-local" className="field" {...bind("interviewAt")} /></label>
      <label>
        <span className="label">Resume sent</span>
        <select className="field" {...bind("resumeId")}>
          <option value="">None</option>
          {data.resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </label>
      <label className="sm:col-span-2"><span className="label">Notes</span><textarea className="field h-28" maxLength={LIMITS.notes} {...bind("notes")} /></label>
      <label className="sm:col-span-2"><span className="label">Job description</span><textarea className="field h-40" maxLength={LIMITS.jobDescription} {...bind("jobDescription")} /></label>
      <div className="sm:col-span-2"><button className="btn-primary">Save details</button></div>
    </form>
  );
}

function Preparation({ application }: { application: Application }) {
  const { data, run } = useWorkspace();
  const { toast } = useFeedback();
  const resume = data.resumes.find((r) => r.id === application.resumeId) ?? data.resumes.find((r) => r.isPrimary);
  const questions = prepQuestions(application.jobDescription, resume?.content ?? "", application.company);
  const [answers, setAnswers] = useState<Record<string, string>>(application.prep);
  const dirty = JSON.stringify(answers) !== JSON.stringify(application.prep);
  const done = questions.filter((q) => answers[q.question]?.trim()).length;

  async function save() {
    const prep = Object.fromEntries(Object.entries(answers).filter(([, v]) => v.trim()));
    if (await run(() => api(`applications/${application.id}`, "PATCH", { prep }))) {
      setAnswers(prep);
      toast("Answers saved.");
    }
  }

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {done} of {questions.length} answered.
          {!application.jobDescription && " Add the job description under Details for questions about its skills."}
        </p>
        <button type="button" className="btn-primary btn-sm" onClick={save} disabled={!dirty}>Save answers</button>
      </div>
      <ol className="mt-4 space-y-4">
        {questions.map((q) => (
          <li key={q.question}>
            <label className="block">
              <span className="block font-semibold">{q.question}</span>
              <span className={`text-xs ${q.basis.includes("not on") ? "text-brick-800" : "text-muted"}`}>{q.basis}</span>
              <textarea className="field mt-1 h-20" maxLength={2000} value={answers[q.question] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.question]: e.target.value })} />
            </label>
          </li>
        ))}
      </ol>
    </section>
  );
}

const SUGGESTED: Record<Status, string[]> = {
  saved: ["Tailor the resume for this job", "Draft a cover letter", "Send the application"],
  applied: ["Check for a reply", "Find a contact at the company"],
  interview: ["Read about the company", "Write answers to the preparation questions", "Send a thank-you note"],
  offer: ["Read the offer in full", "List questions about pay and start date", "Reply to the offer"],
  rejected: ["Ask for feedback", "Note what to change next time"],
};

function Tasks({ application }: { application: Application }) {
  const { data, run } = useWorkspace();
  const mine = data.tasks.filter((t) => t.applicationId === application.id);
  const ideas = SUGGESTED[application.status].filter((idea) => !mine.some((t) => t.title === idea));
  return (
    <section className="card">
      <AddTask applicationId={application.id} />
      {!mine.length && <p className="mt-4 text-sm text-muted">No tasks for this application yet.</p>}
      <div className="mt-2"><TaskList tasks={mine} /></div>
      {!!ideas.length && (
        <div className="mt-4 border-t border-rule pt-3">
          <p className="eyebrow">Common next steps</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <li key={idea}>
                <button type="button" className="btn-ghost btn-sm" onClick={() => run(() => api("tasks", "POST", { title: idea, applicationId: application.id }))}>+ {idea}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Timeline({ application }: { application: Application }) {
  const { setError } = useWorkspace();
  const [events, setEvents] = useState<ApplicationEvent[] | null>(null);
  const [text, setText] = useState("");
  const load = useCallback(
    () => api<ApplicationEvent[]>(`applications/${application.id}/events`).then(setEvents).catch((e) => setError(errorText(e))),
    [application.id, setError],
  );
  useEffect(() => void load(), [load, application.status, application.updatedAt]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api(`applications/${application.id}/events`, "POST", { text });
      setText("");
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  }

  return (
    <aside className="card h-fit">
      <h2 className="text-2xl">History</h2>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input className="field min-w-0 flex-1" aria-label="Add a note to the history" placeholder="Called the recruiter..." required maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-ghost">Log</button>
      </form>
      {!events && <div className="skeleton mt-4 h-24" />}
      <ol className="mt-4 border-l border-rule">
        {events?.map((e) => (
          <li key={e.id} className="rise relative pb-4 pl-4 text-sm last:pb-0">
            <span className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ${e.kind === "note" ? "bg-chalk-500" : "bg-brand-600"}`} aria-hidden />
            <p className="break-words">{e.text}</p>
            <p className="text-xs text-muted">{formatDay(e.createdAt)}</p>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export default function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, run, error } = useWorkspace();
  const { confirm } = useFeedback();
  const router = useRouter();
  const [tab, setTab] = useState<"details" | "tasks" | "prep" | "message" | "offer">("details");
  const application = data.applications.find((a) => a.id === id);

  if (!application) {
    return <Empty title="Application not found" text="It may have been deleted."><Link href="/applications" className="btn-primary">All applications</Link></Empty>;
  }
  const letters = data.letters.filter((l) => l.applicationId === application.id);
  const resume = data.resumes.find((r) => r.id === application.resumeId);
  const step = STATUSES.indexOf(application.status);
  const url = safeUrl(application.jobUrl);

  return (
    <>
      <Link href="/applications" className="link text-sm">All applications</Link>
      <PageTitle title={application.role} intro={[application.company, application.location].filter(Boolean).join(" · ")}>
        {url && <a className="btn-ghost" href={url} target="_blank" rel="noopener noreferrer">Job advert</a>}
        <Link href={`/tailor?application=${application.id}`} className="btn-primary">Tailor for this job</Link>
        <button
          type="button"
          className="btn-danger"
          onClick={async () => {
            if (!(await confirm("Delete this application?", "Its history and interview notes are removed too."))) return;
            router.push("/applications");
            await run(() => api(`applications/${application.id}`, "DELETE"));
          }}
        >
          Delete
        </button>
      </PageTitle>
      <Alert>{error}</Alert>

      <div className="card mb-5">
        <div role="group" aria-label="Stage" className="grid grid-cols-5 gap-1">
          {STATUSES.map((s: Status, i) => (
            <button
              key={s}
              type="button"
              aria-pressed={application.status === s}
              onClick={() => application.status !== s && run(() => api(`applications/${application.id}`, "PATCH", { status: s, ...(s === "applied" && !application.appliedOn && { appliedOn: localDay() }) }))}
              className={`border-t-4 pt-2 text-[11px] font-semibold capitalize transition sm:text-sm ${
                application.status === s
                  ? s === "rejected" ? "border-brick-600 text-brick-800" : "border-brand-600 text-brand-700"
                  : i < step && application.status !== "rejected" ? "border-brand-100 text-muted" : "border-rule text-muted hover:border-ink"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span className={`chip capitalize ${STATUS_STYLE[application.status]}`}>{application.status}</span>
          {application.matchScore !== null && <span><strong>{application.matchScore}%</strong> match</span>}
          {resume && <Link className="link" href={`/resumes/${resume.id}`}>{resume.title}</Link>}
          {letters.map((l) => <Link key={l.id} className="link" href={`/letters?open=${l.id}`}>{l.title}</Link>)}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div role="group" aria-label="Section" className="seg mb-3">
            {([["details", "Details"], ["tasks", "Tasks"], ["prep", "Interview preparation"], ["message", "Message"], ["offer", "Offer terms"]] as const)
              .filter(([key]) => key !== "offer" || application.status === "offer" || application.offer)
              .map(([key, label]) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>
          {tab === "details" && <Details key={`${application.id}-${application.appliedOn}`} application={application} />}
          {tab === "tasks" && <Tasks application={application} />}
          {tab === "message" && <FollowUp key={`${application.id}-${application.status}`} application={application} />}
          {tab === "offer" && <OfferForm key={application.id} application={application} />}
          {tab === "prep" && <Preparation key={application.id} application={application} />}
        </div>
        <Timeline application={application} />
      </div>
    </>
  );
}
