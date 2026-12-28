import type { SupabaseClient } from "@supabase/supabase-js";
import type { Application, NewApplication, Resume, Status } from "../types";
import type { Store } from "./types";

interface ResumeRow {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

interface ApplicationRow {
  id: string;
  company: string;
  role: string;
  status: Status;
  match_score: number | null;
  resume_id: string | null;
  job_description: string;
  job_url: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

const toResume = (r: ResumeRow): Resume => ({
  id: r.id,
  title: r.title,
  content: r.content,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toApplication = (r: ApplicationRow): Application => ({
  id: r.id,
  company: r.company,
  role: r.role,
  status: r.status,
  matchScore: r.match_score,
  resumeId: r.resume_id,
  jobDescription: r.job_description,
  jobUrl: r.job_url,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toRow = (a: Partial<NewApplication>) => {
  const { matchScore, resumeId, jobDescription, jobUrl, ...rest } = a;
  return {
    ...rest,
    ...(matchScore !== undefined && { match_score: matchScore }),
    ...(resumeId !== undefined && { resume_id: resumeId }),
    ...(jobDescription !== undefined && { job_description: jobDescription }),
    ...(jobUrl !== undefined && { job_url: jobUrl }),
  };
};

const check = <T>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data;
};

/** Row level security in supabase/migrations limits every query to the signed-in user. */
export function createSupabaseStore(db: SupabaseClient): Store {
  return {
    async listResumes() {
      const rows = check(await db.from("resumes").select("*").order("updated_at", { ascending: false }));
      return (rows as ResumeRow[]).map(toResume);
    },
    async createResume(input) {
      return toResume(check(await db.from("resumes").insert(input).select().single()) as ResumeRow);
    },
    async updateResume(id, input) {
      check(await db.from("resumes").update(input).eq("id", id));
    },
    async deleteResume(id) {
      check(await db.from("resumes").delete().eq("id", id));
    },
    async listApplications() {
      const rows = check(await db.from("applications").select("*").order("updated_at", { ascending: false }));
      return (rows as ApplicationRow[]).map(toApplication);
    },
    async createApplication(input) {
      return toApplication(check(await db.from("applications").insert(toRow(input)).select().single()) as ApplicationRow);
    },
    async updateApplication(id, patch) {
      check(await db.from("applications").update(toRow(patch)).eq("id", id));
    },
    async deleteApplication(id) {
      check(await db.from("applications").delete().eq("id", id));
    },
    async clear() {
      // A filter is required by the API; row level security still limits this to your own rows.
      check(await db.from("applications").delete().not("id", "is", null));
      check(await db.from("resumes").delete().not("id", "is", null));
    },
  };
}
