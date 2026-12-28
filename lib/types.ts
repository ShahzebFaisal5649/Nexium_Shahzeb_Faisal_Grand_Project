export const STATUSES = ["saved", "applied", "interview", "offer", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export interface Resume {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface Application {
  id: string;
  company: string;
  role: string;
  status: Status;
  matchScore: number | null;
  resumeId: string | null;
  jobDescription: string;
  jobUrl: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type NewResume = Pick<Resume, "title" | "content">;
export type NewApplication = Omit<Application, "id" | "createdAt" | "updatedAt">;

export const LIMITS = {
  resume: 20_000,
  jobDescription: 12_000,
  title: 120,
  notes: 2_000,
  url: 500,
  uploadBytes: 2 * 1024 * 1024,
} as const;
