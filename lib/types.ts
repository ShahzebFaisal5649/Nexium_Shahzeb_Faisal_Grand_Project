export const STATUSES = ["saved", "applied", "interview", "offer", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export const TEMPLATES = ["classic", "modern", "compact"] as const;
export type Template = (typeof TEMPLATES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  headline: string;
  hasRecoveryCode: boolean;
  weeklyGoal: number;
  noticesSeenAt: string | null;
  createdAt: string;
}

export interface Resume {
  id: string;
  title: string;
  content: string;
  /** "tailored" resumes are versions written for one job. */
  kind: "base" | "tailored";
  baseId: string | null;
  role: string;
  company: string;
  jobDescription: string;
  scoreBefore: number | null;
  scoreAfter: number | null;
  template: Template;
  isPrimary: boolean;
  shareToken: string | null;
  shareExpiresAt: string | null;
  shareViews: number;
  shareViewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeVersion {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface Letter {
  id: string;
  title: string;
  content: string;
  applicationId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** The terms of a job offer, typed in by the person who received it. */
export interface Offer {
  currency: string;
  base: number | null;
  bonus: number | null;
  leaveDays: number | null;
  startOn: string | null;
  replyBy: string | null;
  note: string;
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
  location: string;
  salary: string;
  contact: string;
  notes: string;
  appliedOn: string | null;
  followUpOn: string | null;
  interviewAt: string | null;
  /** Interview preparation notes, keyed by question. */
  prep: Record<string, string>;
  offer: Offer | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationEvent {
  id: string;
  kind: "created" | "status" | "note";
  text: string;
  createdAt: string;
}

export interface Task {
  id: string;
  applicationId: string | null;
  title: string;
  dueOn: string | null;
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

/** An achievement kept for reuse across resumes. */
export interface Bullet {
  id: string;
  text: string;
  tag: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEvent {
  applicationId: string;
  kind: ApplicationEvent["kind"];
  text: string;
  createdAt: string;
}

export interface Workspace {
  tasks: Task[];
  bullets: Bullet[];
  resumes: Resume[];
  letters: Letter[];
  applications: Application[];
}

export const LIMITS = {
  resume: 20_000,
  jobDescription: 12_000,
  title: 120,
  notes: 4_000,
  letter: 8_000,
  url: 500,
  uploadBytes: 2 * 1024 * 1024,
  resumesPerUser: 200,
  lettersPerUser: 200,
  applicationsPerUser: 500,
  versionsPerResume: 20,
  taskTitle: 200,
  tasksPerUser: 500,
  bullet: 300,
  bulletsPerUser: 300,
} as const;
