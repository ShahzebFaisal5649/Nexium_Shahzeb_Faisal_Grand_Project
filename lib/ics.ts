// A calendar file for interviews, follow-ups and tasks, readable by any calendar app.
import type { Application, Task } from "./types";

const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([;,])/g, "\\$1");
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export interface Entry {
  id: string;
  title: string;
  /** YYYY-MM-DD for all-day entries, an ISO time otherwise. */
  at: string;
  kind: "interview" | "follow" | "task" | "reply";
  applicationId: string | null;
  done?: boolean;
}

export function entries(applications: Application[], tasks: Task[]): Entry[] {
  const out: Entry[] = [];
  for (const a of applications) {
    if (a.status === "rejected") continue;
    if (a.interviewAt) out.push({ id: `i-${a.id}`, title: `Interview: ${a.role}, ${a.company}`, at: a.interviewAt, kind: "interview", applicationId: a.id });
    if (a.status === "offer" && a.offer?.replyBy) out.push({ id: `r-${a.id}`, title: `Reply to the offer from ${a.company}`, at: a.offer.replyBy, kind: "reply", applicationId: a.id });
    if (a.followUpOn) out.push({ id: `f-${a.id}`, title: `Follow up with ${a.company}`, at: a.followUpOn, kind: "follow", applicationId: a.id });
  }
  for (const t of tasks) {
    if (t.dueOn) out.push({ id: `t-${t.id}`, title: t.title, at: t.dueOn, kind: "task", applicationId: t.applicationId, done: t.done });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

export function toIcs(list: Entry[], now = new Date()): string {
  const events = list
    .filter((e) => !e.done)
    .flatMap((e) => {
      const allDay = e.at.length === 10;
      const next = new Date(`${e.at.slice(0, 10)}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      return [
        "BEGIN:VEVENT",
        `UID:${e.id}@resume-tailor`,
        `DTSTAMP:${stamp(now)}`,
        allDay ? `DTSTART;VALUE=DATE:${e.at.replace(/-/g, "")}` : `DTSTART:${stamp(new Date(e.at))}`,
        allDay ? `DTEND;VALUE=DATE:${stamp(next).slice(0, 8)}` : `DTEND:${stamp(new Date(Date.parse(e.at) + 3_600_000))}`,
        `SUMMARY:${escape(e.title)}`,
        "END:VEVENT",
      ];
    });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Resume Tailor//EN", ...events, "END:VCALENDAR", ""].join("\r\n");
}
