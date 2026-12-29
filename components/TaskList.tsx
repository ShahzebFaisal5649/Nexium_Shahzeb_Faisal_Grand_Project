"use client";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { localDay } from "@/lib/notices";
import { LIMITS, type Task } from "@/lib/types";
import { formatDay } from "./ui";
import { useWorkspace } from "./Workspace";

/** A new task, optionally tied to one application. */
export function AddTask({ applicationId = null }: { applicationId?: string | null }) {
  const { data, run } = useWorkspace();
  const [title, setTitle] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [job, setJob] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const made = await run(() => api("tasks", "POST", { title, dueOn: dueOn || null, applicationId: applicationId ?? (job || null) }));
    setBusy(false);
    if (made) {
      setTitle("");
      setDueOn("");
    }
  }

  return (
    <form onSubmit={add} className="flex flex-wrap gap-2">
      <input className="field min-w-0 flex-1 basis-56" aria-label="New task" placeholder="Add a task" required maxLength={LIMITS.taskTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
      <input type="date" className="field w-auto" aria-label="Due date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
      {!applicationId && !!data.applications.length && (
        <select className="field w-auto max-w-[14rem]" aria-label="For application" value={job} onChange={(e) => setJob(e.target.value)}>
          <option value="">No application</option>
          {data.applications.map((a) => <option key={a.id} value={a.id}>{a.company}: {a.role}</option>)}
        </select>
      )}
      <button className="btn-primary" disabled={busy}>Add</button>
    </form>
  );
}

export function TaskList({ tasks, showJob = false }: { tasks: Task[]; showJob?: boolean }) {
  const { data, run } = useWorkspace();
  const today = localDay();
  return (
    <ul className="divide-y divide-rule">
      {tasks.map((t) => {
        const job = data.applications.find((a) => a.id === t.applicationId);
        const late = !t.done && !!t.dueOn && t.dueOn < today;
        return (
          <li key={t.id} className="flex items-start gap-3 py-2.5 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600"
              aria-label={`Done: ${t.title}`}
              checked={t.done}
              onChange={(e) => run(() => api(`tasks/${t.id}`, "PATCH", { done: e.target.checked }))}
            />
            <span className="min-w-0 flex-1">
              <span className={`block break-words transition ${t.done ? "text-muted line-through" : "font-semibold"}`}>{t.title}</span>
              <span className={`text-xs ${late ? "font-semibold text-brick-800" : "text-muted"}`}>
                {t.dueOn ? `${late ? "Overdue, " : "Due "}${t.dueOn === today ? "today" : formatDay(t.dueOn)}` : "No date"}
                {showJob && job && <> · <Link href={`/applications/${job.id}`} className="underline">{job.company}</Link></>}
              </span>
            </span>
            <button type="button" className="btn btn-sm text-muted hover:text-brick-800" aria-label={`Delete task: ${t.title}`} onClick={() => run(() => api(`tasks/${t.id}`, "DELETE"))}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
