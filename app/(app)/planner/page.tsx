"use client";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AddTask, TaskList } from "@/components/TaskList";
import { Alert, PageTitle } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { downloadText } from "@/lib/download";
import { entries, toIcs, type Entry } from "@/lib/ics";
import { localDay } from "@/lib/notices";

const TONE: Record<Entry["kind"], string> = {
  interview: "bg-chalk-100 text-chalk-800",
  follow: "bg-brand-100 text-brand-700",
  task: "bg-sunk text-ink",
  reply: "bg-good-100 text-good-700",
};
const DOT: Record<Entry["kind"], string> = { interview: "bg-chalk-500", follow: "bg-brand-600", task: "bg-ink", reply: "bg-good-500" };
const dayOf = (e: Entry) => (e.at.length === 10 ? e.at : localDay(new Date(e.at)));

export default function Planner() {
  const { data, error } = useWorkspace();
  const today = localDay();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [picked, setPicked] = useState(today);
  const all = entries(data.applications, data.tasks);

  const [year, m] = month.split("-").map(Number) as [number, number];
  const first = new Date(year, m - 1, 1);
  const lead = (first.getDay() + 6) % 7; // Weeks start on Monday.
  const length = new Date(year, m, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) =>
    i < lead || i >= lead + length ? null : `${month}-${String(i - lead + 1).padStart(2, "0")}`,
  );
  const step = (by: number) => setMonth(localDay(new Date(year, m - 1 + by, 1)).slice(0, 7));
  const onDay = all.filter((e) => dayOf(e) === picked);
  const open = data.tasks.filter((t) => !t.done);
  const done = data.tasks.filter((t) => t.done);

  return (
    <>
      <PageTitle title="Planner" intro="Interviews, follow-ups and tasks in one place.">
        <button type="button" className="btn-ghost" disabled={!all.some((e) => !e.done)} onClick={() => downloadText(toIcs(all), "resume-tailor.ics", "text/calendar")}>
          <Download className="h-4 w-4" aria-hidden /> Calendar file
        </button>
      </PageTitle>
      <Alert>{error}</Alert>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="card h-fit p-3 sm:p-5" aria-label="Calendar">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-2xl">{first.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
            <div className="flex gap-1">
              <button type="button" className="btn-ghost btn-sm" aria-label="Previous month" onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" aria-hidden /></button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => { setMonth(today.slice(0, 7)); setPicked(today); }}>Today</button>
              <button type="button" className="btn-ghost btn-sm" aria-label="Next month" onClick={() => step(1)}><ChevronRight className="h-4 w-4" aria-hidden /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted" aria-hidden>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d}>{d}</span>)}
          </div>
          <div key={month} className="rise mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, i) => {
              if (!day) return <span key={i} />;
              const here = all.filter((e) => dayOf(e) === day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={picked === day}
                  aria-label={`${day}, ${here.length} item${here.length === 1 ? "" : "s"}`}
                  onClick={() => setPicked(day)}
                  className={`flex min-h-12 min-w-0 flex-col items-stretch gap-1 rounded-lg border p-1 text-left transition sm:min-h-24 ${
                    picked === day ? "border-brand-600 bg-brand-50" : "border-rule hover:border-ink/40"
                  }`}
                >
                  <span className={`self-start rounded-md px-1 text-xs font-semibold ${day === today ? "bg-ink text-white" : ""}`}>{Number(day.slice(8))}</span>
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {here.slice(0, 4).map((e) => <span key={e.id} className={`h-1.5 w-1.5 rounded-full ${DOT[e.kind]}`} />)}
                  </span>
                  <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                    {here.slice(0, 3).map((e) => (
                      <span key={e.id} className={`truncate rounded px-1 text-[10px] font-semibold leading-4 ${TONE[e.kind]} ${e.done ? "line-through opacity-60" : ""}`}>{e.title}</span>
                    ))}
                    {here.length > 3 && <span className="text-[10px] text-muted">+{here.length - 3} more</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 border-t border-rule pt-3" aria-live="polite">
            <p className="text-sm font-semibold">{new Date(`${picked}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
            {!onDay.length && <p className="mt-1 text-sm text-muted">Nothing on this day.</p>}
            <ul className="mt-2 space-y-1.5">
              {onDay.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`chip capitalize ${TONE[e.kind]}`}>{e.kind === "follow" ? "Follow up" : e.kind === "reply" ? "Offer reply" : e.kind}</span>
                  <span className={e.done ? "text-muted line-through" : ""}>{e.title}</span>
                  {e.at.length > 10 && <span className="text-muted">{new Date(e.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>}
                  {e.applicationId && <Link className="link text-xs" href={`/applications/${e.applicationId}`}>Open</Link>}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="card h-fit" aria-label="Tasks">
          <h2 className="mb-3 text-2xl">Tasks</h2>
          <AddTask />
          {!open.length && <p className="mt-4 text-sm text-muted">No open tasks. Add what you need to do next.</p>}
          <div className="mt-2"><TaskList tasks={open} showJob /></div>
          {!!done.length && (
            <details className="mt-3 border-t border-rule pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-muted">Finished ({done.length})</summary>
              <TaskList tasks={done} showJob />
            </details>
          )}
        </section>
      </div>
    </>
  );
}
