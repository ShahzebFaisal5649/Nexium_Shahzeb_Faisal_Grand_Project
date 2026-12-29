"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Empty, Modal, PageTitle, STATUS_BAR, STATUS_STYLE, formatDay, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { analyze } from "@/lib/analyze";
import { api } from "@/lib/api-client";
import { toCsv } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import { localDay } from "@/lib/notices";
import { LIMITS, STATUSES, type Application, type Status } from "@/lib/types";

function AddForm({ onClose }: { onClose: () => void }) {
  const { data, run, error } = useWorkspace();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const primary = data.resumes.find((r) => r.isPrimary);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const twin = data.applications.find((a) => same(a.company, company) && same(a.role, role));

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const description = form.jobDescription?.trim() ?? "";
    setBusy(true);
    const made = await run(() =>
      api<Application>("applications", "POST", {
        ...form,
        resumeId: primary?.id ?? null,
        appliedOn: form.status === "applied" ? localDay() : null,
        matchScore: primary && description.length >= 30 ? analyze(primary.content, description).score : null,
      }),
    );
    setBusy(false);
    if (made) router.push(`/applications/${made.id}`);
  }

  return (
    <Modal title="Add an application" onClose={onClose} wide>
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Alert>{error}</Alert></div>
        <label><span className="label">Company</span><input name="company" value={company} onChange={(e) => setCompany(e.target.value)} className="field" maxLength={LIMITS.title} required autoFocus /></label>
        <label><span className="label">Role</span><input name="role" value={role} onChange={(e) => setRole(e.target.value)} className="field" maxLength={LIMITS.title} required /></label>
        {twin && (
          <p className="pop rounded-lg bg-chalk-100 px-3 py-2 text-sm text-chalk-800 sm:col-span-2" role="status">
            You already have this role at {twin.company} ({twin.status}). <Link className="underline" href={`/applications/${twin.id}`}>Open it</Link>
          </p>
        )}
        <label><span className="label">Location</span><input name="location" className="field" maxLength={LIMITS.title} /></label>
        <label>
          <span className="label">Stage</span>
          <select name="status" className="field capitalize">{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </label>
        <label className="sm:col-span-2"><span className="label">Job link (optional)</span><input name="jobUrl" type="url" className="field" maxLength={LIMITS.url} placeholder="https://" /></label>
        <label className="sm:col-span-2">
          <span className="label">Job description (optional)</span>
          <textarea name="jobDescription" className="field h-28" maxLength={LIMITS.jobDescription} />
          <span className="mt-1 block text-xs text-muted">With the description, the job gets a match score against your main resume.</span>
        </label>
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy ? "Saving..." : "Save application"}</button></div>
      </form>
    </Modal>
  );
}

export default function Applications() {
  const { data, run, error } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "score" | "company">("recent");
  const [dragging, setDragging] = useState("");
  const [over, setOver] = useState<Status | "">("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("add")) setAdding(true);
  }, []);

  const q = search.trim().toLowerCase();
  const shown = data.applications
    .filter((a) => !q || `${a.company} ${a.role} ${a.location} ${a.notes}`.toLowerCase().includes(q))
    .sort((a, b) =>
      sort === "score" ? (b.matchScore ?? -1) - (a.matchScore ?? -1)
      : sort === "company" ? a.company.localeCompare(b.company)
      : b.createdAt.localeCompare(a.createdAt),
    );

  const move = async (id: string, status: Status) => {
    const found = data.applications.find((a) => a.id === id);
    if (found && found.status !== status && (await run(() => api(`applications/${id}`, "PATCH", { status, ...(status === "applied" && !found.appliedOn && { appliedOn: localDay() }) })))) {
      toast(`${found.company} moved to ${status}.`);
    }
  };

  const stageSelect = (a: Application) => (
    <select
      aria-label={`Stage of ${a.role} at ${a.company}`}
      className={`chip cursor-pointer border-0 capitalize ${STATUS_STYLE[a.status]}`}
      value={a.status}
      onChange={(e) => move(a.id, e.target.value as Status)}
    >
      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
    </select>
  );

  const flag = (a: Application) =>
    a.followUpOn && a.followUpOn <= localDay() && a.status !== "rejected" ? (
      <span className="chip bg-chalk-100 text-chalk-800">Follow up</span>
    ) : null;

  return (
    <>
      <PageTitle title="Applications" intro="Drag a card to another column, or change its stage from the card.">
        <button type="button" className="btn-ghost" disabled={!shown.length} onClick={() => downloadText(toCsv(shown), "applications.csv", "text/csv")}>Export CSV</button>
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> Add application</button>
      </PageTitle>
      <Alert>{!adding && error}</Alert>
      {adding && <AddForm onClose={() => setAdding(false)} />}

      {!data.applications.length ? (
        <Empty title="No applications yet" text="Add a job you are interested in, or save one from the Tailor page.">
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}>Add application</button>
        </Empty>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div role="group" aria-label="View" className="seg">
              {(["board", "list"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>
              ))}
            </div>
            <input type="search" aria-label="Search applications" className="field min-w-0 max-w-xs flex-1 basis-48" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Company, role, place or note" />
            <select aria-label="Sort by" className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="recent">Newest first</option>
              <option value="score">Best match first</option>
              <option value="company">By company</option>
            </select>
          </div>

          {!shown.length && <Empty title="No applications match" text="Clear the search to see them all." />}

          {view === "board" && !!shown.length && (
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
              {STATUSES.map((status) => {
                const column = shown.filter((a) => a.status === status);
                return (
                  <section
                    key={status}
                    aria-label={status}
                    onDragOver={(e) => { e.preventDefault(); setOver(status); }}
                    onDragLeave={() => setOver("")}
                    onDrop={(e) => { e.preventDefault(); setOver(""); void move(e.dataTransfer.getData("text/plain"), status); }}
                    className={`w-64 shrink-0 snap-start rounded-xl border p-2 transition-colors xl:w-auto xl:min-w-0 xl:flex-1 ${over === status ? "border-brand-600 bg-brand-50" : "border-rule bg-sunk"}`}
                  >
                    <h2 className="flex items-center gap-2 px-1 py-1 text-lg capitalize">
                      <span className={`h-2.5 w-2.5 rounded-full ${STATUS_BAR[status]}`} aria-hidden />
                      {status}
                      <span className="ml-auto font-sans text-xs text-muted">{column.length}</span>
                    </h2>
                    <ul className="mt-1 min-h-24 space-y-2">
                      {column.map((a) => (
                        <li
                          key={a.id}
                          draggable
                          onDragStart={(e) => { e.dataTransfer.setData("text/plain", a.id); setDragging(a.id); }}
                          onDragEnd={() => { setDragging(""); setOver(""); }}
                          className={`card lift pop cursor-grab p-3 ${dragging === a.id ? "opacity-40" : ""}`}
                        >
                          <Link href={`/applications/${a.id}`} className="block" draggable={false}>
                            <span className="block break-words text-sm font-bold">{a.role}</span>
                            <span className="block break-words text-sm text-muted">{a.company}</span>
                          </Link>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {a.matchScore !== null && <span className="chip bg-paper">{a.matchScore}%</span>}
                            {flag(a)}
                            <span className="ml-auto">{stageSelect(a)}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}

          {view === "list" && (
            <ul className="space-y-2">
              {shown.map((a) => (
                <li key={a.id} className="card flex flex-wrap items-center gap-3 p-4">
                  <Link href={`/applications/${a.id}`} className="min-w-0 flex-1 basis-52">
                    <span className="block font-bold">{a.role}</span>
                    <span className="text-sm text-muted">{[a.company, a.location, `added ${formatDay(a.createdAt)}`].filter(Boolean).join(" · ")}</span>
                  </Link>
                  {flag(a)}
                  {a.matchScore !== null && <span className="chip bg-paper">{a.matchScore}% match</span>}
                  {stageSelect(a)}
                  <button
                    type="button"
                    className="btn btn-sm text-brick-800"
                    aria-label={`Delete the ${a.role} application at ${a.company}`}
                    onClick={async () => {
                      if (await confirm("Delete this application?", `${a.role} at ${a.company} and its history will be removed.`)) await run(() => api(`applications/${a.id}`, "DELETE"));
                    }}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
