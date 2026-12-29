// Numbers for the Insights page, worked out from the person's own applications and their history.
import type { Application, HistoryEvent, Status } from "./types";

const STAGES = new Set(["saved", "applied", "interview", "offer", "rejected"]);

/** Every stage an application has been in, read from its history plus where it is now. */
export function stagesReached(app: Application, history: HistoryEvent[]): Set<Status> {
  const seen = new Set<Status>([app.status]);
  for (const e of history) {
    if (e.applicationId !== app.id) continue;
    for (const word of e.text.split(/\s+/)) if (STAGES.has(word)) seen.add(word as Status);
  }
  return seen;
}

export interface Funnel {
  applied: number;
  interview: number;
  offer: number;
  rejected: number;
  /** Days from the applied date to the first move to interview. */
  daysToInterview: number | null;
  averageScore: { interviewed: number | null; other: number | null };
}

const mean = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

export function funnel(applications: Application[], history: HistoryEvent[]): Funnel {
  let applied = 0, interview = 0, offer = 0, rejected = 0;
  const waits: number[] = [];
  const heard: number[] = [];
  const other: number[] = [];
  for (const app of applications) {
    const seen = stagesReached(app, history);
    // An interview or offer implies an application was sent, even if that stage was skipped.
    const got = seen.has("interview") || seen.has("offer");
    if (!(got || seen.has("applied") || app.appliedOn)) continue;
    applied++;
    if (got) interview++;
    if (seen.has("offer")) offer++;
    if (app.status === "rejected") rejected++;
    if (app.matchScore !== null) (got ? heard : other).push(app.matchScore);
    const moved = history.find((e) => e.applicationId === app.id && /to interview$/.test(e.text));
    if (moved && app.appliedOn) {
      const days = Math.round((Date.parse(moved.createdAt) - Date.parse(`${app.appliedOn}T00:00:00Z`)) / 86_400_000);
      if (days >= 0) waits.push(days);
    }
  }
  return { applied, interview, offer, rejected, daysToInterview: mean(waits), averageScore: { interviewed: mean(heard), other: mean(other) } };
}

/** Applications sent since Monday of the current week (dates are YYYY-MM-DD). */
export function sentThisWeek(applications: Application[], today: string): number {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  const monday = date.toISOString().slice(0, 10);
  return applications.filter((a) => a.appliedOn && a.appliedOn >= monday && a.appliedOn <= today).length;
}
