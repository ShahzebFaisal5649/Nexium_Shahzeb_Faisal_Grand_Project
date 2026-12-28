"use client";
import { useState } from "react";
import { Alert, Empty, PageTitle, STATUS_STYLE, useData } from "@/components/ui";
import { toCsv } from "@/lib/backup";
import { getStore } from "@/lib/client";
import { downloadText } from "@/lib/download";
import { LIMITS, STATUSES, type Application, type Status } from "@/lib/types";
import { safeUrl } from "@/lib/url";

export default function Applications() {
  const { data, error, setError, run } = useData();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "score" | "company">("recent");

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (!text("company") || !text("role")) return setError("Company and role are required.");
    if (text("jobUrl") && !safeUrl(text("jobUrl"))) return setError("The link must start with http:// or https://.");
    const ok = await run(() =>
      getStore().createApplication({
        company: text("company"), role: text("role"), status: "saved", matchScore: null,
        resumeId: null, jobDescription: "", jobUrl: safeUrl(text("jobUrl")), notes: "",
      }),
    );
    if (ok) setAdding(false);
  }

  const update = (a: Application, patch: Partial<Application>) => run(() => getStore().updateApplication(a.id, patch));
  const q = search.trim().toLowerCase();
  const shown = (data?.applications ?? [])
    .filter((a) => (filter === "all" || a.status === filter) && (!q || `${a.company} ${a.role} ${a.notes}`.toLowerCase().includes(q)))
    .sort((a, b) =>
      sort === "score" ? (b.matchScore ?? -1) - (a.matchScore ?? -1)
      : sort === "company" ? a.company.localeCompare(b.company)
      : b.createdAt.localeCompare(a.createdAt),
    );

  return (
    <>
      <PageTitle title="Applications">
        <button className="btn-primary" onClick={() => setAdding(!adding)}>{adding ? "Close" : "Add application"}</button>
      </PageTitle>
      <Alert>{error}</Alert>

      {adding && (
        <form onSubmit={add} className="card mb-4 grid gap-3 sm:grid-cols-3">
          <label><span className="label">Company</span><input name="company" className="field" maxLength={LIMITS.title} required /></label>
          <label><span className="label">Role</span><input name="role" className="field" maxLength={LIMITS.title} required /></label>
          <label><span className="label">Job link (optional)</span><input name="jobUrl" type="url" className="field" maxLength={LIMITS.url} /></label>
          <button className="btn-primary sm:col-start-1">Save application</button>
        </form>
      )}

      {!!data?.applications.length && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)} className={`chip capitalize ${filter === s ? "bg-ink text-white" : "border border-slate-300 bg-white"}`}>
              {s} {data.applications.filter((a) => s === "all" || a.status === s).length}
            </button>
          ))}
        </div>
      )}

      {!!data?.applications.length && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="min-w-[12rem] flex-1"><span className="label">Search</span><input type="search" className="field" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Company, role or note" /></label>
          <label>
            <span className="label">Sort by</span>
            <select className="field" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="recent">Newest</option>
              <option value="score">Match score</option>
              <option value="company">Company</option>
            </select>
          </label>
          <button className="btn-ghost" onClick={() => downloadText(toCsv(shown), "applications.csv", "text/csv")} disabled={!shown.length}>Export CSV</button>
        </div>
      )}

      {data && !shown.length && (
        <Empty title={data.applications.length ? "No applications match" : "No applications yet"}>
          {data.applications.length ? "Pick another filter or clear the search." : "Add one here, or save one from the Tailor page."}
        </Empty>
      )}

      <ul className="space-y-3">
        {shown.map((a) => (
          <li key={a.id} className="card">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{a.role}</h2>
                <p className="text-sm text-slate-600">
                  {a.company} &middot; added {new Date(a.createdAt).toLocaleDateString()}
                  {safeUrl(a.jobUrl) && <> &middot; <a className="text-brand-700 underline" href={safeUrl(a.jobUrl)} target="_blank" rel="noopener noreferrer">job advert</a></>}
                </p>
              </div>
              {a.matchScore !== null && <span className="chip bg-slate-100">{a.matchScore}% match</span>}
              <select aria-label={`Status of ${a.role} at ${a.company}`} className={`chip border-0 capitalize ${STATUS_STYLE[a.status]}`} value={a.status} onChange={(e) => update(a, { status: e.target.value as Status })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button
                className="btn-danger"
                onClick={() => {
                  if (window.confirm(`Delete the ${a.role} application?`)) void run(() => getStore().deleteApplication(a.id));
                }}
              >
                Delete
              </button>
            </div>
            <label className="mt-3 block">
              <span className="sr-only">Notes</span>
              <textarea
                className="field h-16" placeholder="Notes: contacts, dates, follow-ups" maxLength={LIMITS.notes}
                defaultValue={a.notes} onBlur={(e) => e.target.value !== a.notes && update(a, { notes: e.target.value })}
              />
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}
