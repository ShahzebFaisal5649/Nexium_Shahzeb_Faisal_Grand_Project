import type { Application } from "./types";

export function toCsv(applications: Application[]): string {
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    // Spreadsheets would run a cell that starts like a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = applications.map((a) => [
    a.company, a.role, a.status, a.matchScore, a.location, a.salary, a.contact,
    a.appliedOn, a.followUpOn, a.createdAt.slice(0, 10), a.jobUrl, a.notes,
  ]);
  const head = ["Company", "Role", "Status", "Match %", "Location", "Salary", "Contact", "Applied", "Follow up", "Added", "Job link", "Notes"];
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
