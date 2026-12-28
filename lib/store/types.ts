import type { Application, NewApplication, NewResume, Resume } from "../types";

export interface Store {
  listResumes(): Promise<Resume[]>;
  createResume(input: NewResume): Promise<Resume>;
  updateResume(id: string, input: NewResume): Promise<void>;
  deleteResume(id: string): Promise<void>;
  listApplications(): Promise<Application[]>;
  createApplication(input: NewApplication): Promise<Application>;
  updateApplication(id: string, patch: Partial<NewApplication>): Promise<void>;
  deleteApplication(id: string): Promise<void>;
  clear(): Promise<void>;
}
