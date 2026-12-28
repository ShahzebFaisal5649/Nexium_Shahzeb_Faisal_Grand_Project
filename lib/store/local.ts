import type { Application, Resume } from "../types";
import type { Store } from "./types";

const KEY = "resume-tailor:v1";

interface Data {
  resumes: Resume[];
  applications: Application[];
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** Demo mode: everything stays in this browser. */
export function createLocalStore(storage: Storage): Store {
  const read = (): Data => {
    try {
      const data = JSON.parse(storage.getItem(KEY) ?? "null");
      if (Array.isArray(data?.resumes) && Array.isArray(data?.applications)) return data;
    } catch {}
    return { resumes: [], applications: [] };
  };
  const write = (data: Data) => {
    try {
      storage.setItem(KEY, JSON.stringify(data));
    } catch {
      throw new Error("Browser storage is full or blocked, so nothing was saved.");
    }
  };
  const newest = <T extends { updatedAt: string }>(items: T[]) =>
    [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const stamp = () => {
    const now = new Date().toISOString();
    return { id: crypto.randomUUID(), createdAt: now, updatedAt: now };
  };

  return {
    async listResumes() {
      return newest(read().resumes);
    },
    async createResume(input) {
      const data = read();
      const resume = { ...input, ...stamp() };
      write({ ...data, resumes: [...data.resumes, resume] });
      return resume;
    },
    async updateResume(id, input) {
      const data = read();
      write({
        ...data,
        resumes: data.resumes.map((r) => (r.id === id ? { ...r, ...input, updatedAt: new Date().toISOString() } : r)),
      });
    },
    async deleteResume(id) {
      const data = read();
      write({
        resumes: data.resumes.filter((r) => r.id !== id),
        applications: data.applications.map((a) => (a.resumeId === id ? { ...a, resumeId: null } : a)),
      });
    },
    async listApplications() {
      return newest(read().applications);
    },
    async createApplication(input) {
      const data = read();
      const application = { ...input, ...stamp() };
      write({ ...data, applications: [...data.applications, application] });
      return application;
    },
    async updateApplication(id, patch) {
      const data = read();
      write({
        ...data,
        applications: data.applications.map((a) =>
          a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a,
        ),
      });
    },
    async deleteApplication(id) {
      const data = read();
      write({ ...data, applications: data.applications.filter((a) => a.id !== id) });
    },
    async clear() {
      storage.removeItem(KEY);
    },
  };
}
