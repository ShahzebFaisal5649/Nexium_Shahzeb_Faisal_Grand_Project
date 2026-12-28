import { z } from "zod";
import { LIMITS, STATUSES, type Application } from "./types";
import type { Store } from "./store/types";
import { safeUrl } from "./url";

const schema = z.object({
  resumes: z.array(z.object({ id: z.string(), title: z.string().min(1).max(LIMITS.title), content: z.string().max(LIMITS.resume) })).max(200),
  applications: z
    .array(
      z.object({
        company: z.string().min(1).max(LIMITS.title),
        role: z.string().min(1).max(LIMITS.title),
        status: z.enum(STATUSES),
        matchScore: z.number().int().min(0).max(100).nullable(),
        resumeId: z.string().nullable(),
        jobDescription: z.string().max(LIMITS.jobDescription),
        jobUrl: z.string().max(LIMITS.url),
        notes: z.string().max(LIMITS.notes),
      }),
    )
    .max(1000),
});

/** Adds the contents of an exported JSON file. Existing data is left as it is. */
export async function restore(json: string, store: Store) {
  let data: z.infer<typeof schema>;
  try {
    data = schema.parse(JSON.parse(json));
  } catch {
    throw new Error("That file is not a Resume Tailor export.");
  }
  const ids = new Map<string, string>();
  for (const { id, title, content } of data.resumes) {
    ids.set(id, (await store.createResume({ title, content })).id);
  }
  for (const a of data.applications) {
    await store.createApplication({ ...a, jobUrl: safeUrl(a.jobUrl), resumeId: ids.get(a.resumeId ?? "") ?? null });
  }
  return { resumes: data.resumes.length, applications: data.applications.length };
}

export function toCsv(applications: Application[]): string {
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    // Spreadsheets would run a cell that starts like a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const rows = applications.map((a) => [a.company, a.role, a.status, a.matchScore, a.createdAt.slice(0, 10), a.jobUrl, a.notes]);
  return [["Company", "Role", "Status", "Match %", "Added", "Job link", "Notes"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
