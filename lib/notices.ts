import type { Application } from "./types";

export interface Notice {
  id: string;
  applicationId: string;
  title: string;
  detail: string;
  /** When this became worth telling you about. */
  since: string;
  due: string;
}

/** The local calendar day as YYYY-MM-DD. */
export const localDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Reminders shown inside the app. Nothing is emailed. */
export function notices(applications: Application[], now = new Date()): Notice[] {
  const today = localDay(now);
  const out: Notice[] = [];
  for (const a of applications) {
    if (a.status === "rejected") continue;
    if (a.followUpOn && a.followUpOn <= today) {
      out.push({
        id: `f-${a.id}`, applicationId: a.id, title: `Follow up with ${a.company}`,
        detail: a.followUpOn === today ? "Due today" : "Overdue", since: `${a.followUpOn}T00:00:00.000Z`, due: a.followUpOn,
      });
    }
    const replyBy = a.status === "offer" ? a.offer?.replyBy : null;
    if (replyBy && replyBy >= today && (Date.parse(replyBy) - Date.parse(today)) / 86_400_000 <= 7) {
      out.push({
        id: `r-${a.id}`, applicationId: a.id, title: `Reply to ${a.company}`,
        detail: replyBy === today ? "The offer needs an answer today" : `Offer answer due ${new Date(`${replyBy}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`,
        since: new Date(Date.parse(replyBy) - 7 * 86_400_000).toISOString(), due: replyBy,
      });
    }
    if (a.interviewAt) {
      const at = new Date(a.interviewAt);
      const days = (at.getTime() - now.getTime()) / 86_400_000;
      if (days > -0.1 && days <= 7) {
        out.push({
          id: `i-${a.id}`, applicationId: a.id, title: `Interview at ${a.company}`,
          detail: at.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
          since: new Date(at.getTime() - 7 * 86_400_000).toISOString(), due: a.interviewAt,
        });
      }
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}
