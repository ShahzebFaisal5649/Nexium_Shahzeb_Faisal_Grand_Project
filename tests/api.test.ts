// The real API handlers against a real Postgres (PGlite, in memory).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { EXAMPLE_JOB, EXAMPLE_RESUME } from "@/lib/example";
import { connectPglite, getDb, migrate, type Db } from "@/lib/server/db";
import { handle } from "@/lib/server/router";
import type { Application, Resume, Workspace } from "@/lib/types";

let db: Db;
beforeAll(async () => {
  db = await migrate(await connectPglite());
}, 60_000);
afterAll(() => db.close());

let ips = 0;
function client(ip = `10.0.0.${++ips}`) {
  let cookie = "";
  return async function call<T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const form = body instanceof FormData;
    const response = await handle(
      new Request(`http://localhost/api/${path}`, {
        method,
        headers: {
          host: "localhost",
          "x-real-ip": ip,
          "x-requested-with": "resume-tailor",
          ...(cookie && { cookie }),
          ...(!form && { "content-type": "application/json" }),
          ...headers,
        },
        body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      }),
      db,
    );
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    return { status: response.status, data: (await response.json()) as T & { error?: string }, set };
  };
}

async function account(email: string) {
  const call = client();
  expect((await call("POST", "auth/register", { name: "Test Person", email, password: "correct horse" })).status).toBe(200);
  return call;
}

const newResume = { title: "General", content: EXAMPLE_RESUME };
const newJob = { company: "Lumen", role: "Developer", jobDescription: EXAMPLE_JOB };

describe("database", () => {
  it("creates every table in the resume_tailor schema and none in public", async () => {
    const tables = await db.query<{ table_schema: string; table_name: string }>(
      "select table_schema, table_name from information_schema.tables where table_schema not in ('pg_catalog', 'information_schema')",
    );
    expect(tables.filter((t) => t.table_schema === "public")).toEqual([]);
    expect(tables.map((t) => t.table_name).sort()).toEqual(
      ["application_events", "applications", "bullets", "letters", "meta", "rate_limits", "resume_versions", "resumes", "sessions", "tasks", "users"],
    );
    expect(new Set(tables.map((t) => t.table_schema))).toEqual(new Set(["resume_tailor"]));
  });
  it("can be migrated again", async () => {
    await expect(migrate(db)).resolves.toBe(db);
  });
  it("is not replaced by local storage when a deployment has none", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("POSTGRES_URL", "");
    expect(await getDb()).toBeNull();
    const response = await handle(new Request("http://localhost/api/me"));
    expect(response.status).toBe(503);
    vi.unstubAllEnvs();
    (globalThis as { resumeTailorDb?: unknown }).resumeTailorDb = undefined;
  });
});

describe("accounts", () => {
  it("registers, signs in and out, and stores no plain password or token", async () => {
    const call = client();
    const made = await call("POST", "auth/register", { name: "Ana", email: "Ana@Example.com", password: "correct horse" });
    expect(made.set).toContain("HttpOnly");
    expect(made.data).toMatchObject({ user: { email: "ana@example.com" } });
    expect((await call("GET", "me")).data).toMatchObject({ user: { name: "Ana" } });
    const [row] = await db.query<{ password_hash: string }>("select password_hash from resume_tailor.users where email = 'ana@example.com'");
    expect(row!.password_hash).toMatch(/^scrypt\$/);
    expect(row!.password_hash).not.toContain("correct horse");
    await call("POST", "auth/logout");
    expect((await call("GET", "workspace")).status).toBe(401);
    expect((await call("POST", "auth/login", { email: "ana@example.com", password: "wrong one" })).status).toBe(401);
    expect((await call("POST", "auth/login", { email: "nobody@example.com", password: "wrong one" })).status).toBe(401);
    expect((await call("POST", "auth/login", { email: "ana@example.com", password: "correct horse" })).status).toBe(200);
  });
  it("refuses duplicates, weak passwords and cross-site requests", async () => {
    await account("dup@example.com");
    const call = client();
    expect((await call("POST", "auth/register", { name: "X", email: "dup@example.com", password: "correct horse" })).status).toBe(409);
    expect((await call("POST", "auth/register", { name: "X", email: "x@example.com", password: "short" })).data.error).toContain("8 characters");
    expect((await call("POST", "auth/register", {}, { origin: "https://evil.example" })).status).toBe(403);
    expect((await call("POST", "auth/register", {}, { "x-requested-with": "" })).status).toBe(403);
  });
  it("limits repeated sign-in attempts in the database", async () => {
    const call = client();
    let status = 0;
    for (let i = 0; i < 10; i++) status = (await call("POST", "auth/login", { email: "slow@example.com", password: "nope-nope" })).status;
    expect(status).toBe(429);
  });
  it("resets a password with a recovery code, once", async () => {
    const call = await account("lost@example.com");
    const { data } = await call<{ code: string }>("POST", "me/recovery-code");
    const other = client();
    const input = { email: "lost@example.com", code: data.code.toLowerCase(), password: "brand new pass" };
    expect((await other("POST", "auth/recover", input)).status).toBe(200);
    expect((await call("GET", "workspace")).status).toBe(401);
    expect((await other("POST", "auth/recover", input)).status).toBe(401);
  });
  it("gives a recovery code at sign-up, and a new one after it is used", async () => {
    const first = client();
    const made = await first<{ recoveryCode: string }>("POST", "auth/register", { name: "New Person", email: "fresh@example.com", password: "correct horse" });
    const other = client();
    const used = await other<{ recoveryCode: string }>("POST", "auth/recover", { email: "fresh@example.com", code: made.data.recoveryCode, password: "brand new pass" });
    expect(used.status).toBe(200);
    expect(used.data.recoveryCode).not.toBe(made.data.recoveryCode);
    const again = { email: "fresh@example.com", password: "another new pass" };
    expect((await client()("POST", "auth/recover", { ...again, code: made.data.recoveryCode })).status).toBe(401);
    expect((await client()("POST", "auth/recover", { ...again, code: used.data.recoveryCode })).status).toBe(200);
  });
  it("deletes an account and all its rows", async () => {
    const call = await account("bye@example.com");
    await call("POST", "resumes", newResume);
    expect((await call("DELETE", "me", { password: "wrong" })).status).toBe(400);
    expect((await call("DELETE", "me", { password: "correct horse" })).status).toBe(200);
    expect((await call("GET", "workspace")).status).toBe(401);
    const left = await db.query("select 1 from resume_tailor.resumes r left join resume_tailor.users u on u.id = r.user_id where u.id is null");
    expect(left).toEqual([]);
  });
});

describe("product data", () => {
  it("saves resumes, keeps earlier drafts and shares only the text", async () => {
    const call = await account("cv@example.com");
    const made = (await call<Resume>("POST", "resumes", newResume)).data;
    expect(made.isPrimary).toBe(true);
    await call("PATCH", `resumes/${made.id}`, { content: "Changed text" });
    const versions = (await call<{ content: string }[]>("GET", `resumes/${made.id}/versions`)).data;
    expect(versions.map((v) => v.content)).toEqual([EXAMPLE_RESUME]);
    const shared = (await call<Resume>("POST", `resumes/${made.id}/share`, { on: true })).data;
    const open = await client()("GET", `share/${shared.shareToken}`);
    expect(open.data).toEqual({ title: "Changed text", content: "Changed text", template: "classic" });
    await call("POST", `resumes/${made.id}/share`, { on: false });
    expect((await client()("GET", `share/${shared.shareToken}`)).status).toBe(404);
  });

  it("tracks an application with history, letters and follow-ups", async () => {
    const call = await account("jobs@example.com");
    const made = (await call<Application>("POST", "applications", newJob)).data;
    expect(made.appliedOn).toBeNull();
    const moved = (await call<Application>("PATCH", `applications/${made.id}`, { status: "applied", followUpOn: "2026-01-20" })).data;
    expect(moved.appliedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(moved.followUpOn).toBe("2026-01-20");
    await call("POST", `applications/${made.id}/events`, { text: "Rang the recruiter" });
    const events = (await call<{ text: string }[]>("GET", `applications/${made.id}/events`)).data;
    expect(events.map((e) => e.text)).toEqual(["Rang the recruiter", "Moved from saved to applied", "Added as saved"]);
    const prep = (await call<Application>("PATCH", `applications/${made.id}`, { prep: { "Why us?": "Because" } })).data;
    expect(prep.prep).toEqual({ "Why us?": "Because" });
    await call("POST", "letters", { title: "L", content: "Dear team", applicationId: made.id });
    await call("DELETE", `applications/${made.id}`);
    const after = (await call<Workspace>("GET", "workspace")).data;
    expect(after.applications).toEqual([]);
    expect(after.letters[0]!.applicationId).toBeNull();
  });

  it("validates input", async () => {
    const call = await account("bad@example.com");
    expect((await call("POST", "applications", { company: "", role: "x" })).status).toBe(400);
    expect((await call("POST", "applications", { ...newJob, jobUrl: "javascript:alert(1)" })).data.error).toContain("http");
    expect((await call("POST", "resumes", { title: "A", content: "x".repeat(20_001) })).status).toBe(400);
    expect((await call("PATCH", "resumes/not-an-id", { title: "A" })).status).toBe(404);
  });

  it("keeps one account's data away from another", async () => {
    const ana = await account("first@example.com");
    const ben = await account("second@example.com");
    const resume = (await ana<Resume>("POST", "resumes", newResume)).data;
    const application = (await ana<Application>("POST", "applications", newJob)).data;
    const letter = (await ana<{ id: string }>("POST", "letters", { title: "L", content: "c" })).data;
    expect((await ben<Workspace>("GET", "workspace")).data).toEqual({ resumes: [], letters: [], applications: [], tasks: [], bullets: [] });
    for (const [method, path, body] of [
      ["PATCH", `resumes/${resume.id}`, { title: "mine" }],
      ["DELETE", `resumes/${resume.id}`],
      ["GET", `resumes/${resume.id}/versions`],
      ["POST", `resumes/${resume.id}/share`, { on: true }],
      ["PATCH", `applications/${application.id}`, { notes: "x" }],
      ["GET", `applications/${application.id}/events`],
      ["DELETE", `applications/${application.id}`],
      ["PATCH", `letters/${letter.id}`, { title: "x" }],
      ["DELETE", `letters/${letter.id}`],
      ["POST", "applications", { ...newJob, resumeId: resume.id }],
      ["POST", "letters", { title: "x", content: "y", applicationId: application.id }],
      ["POST", "resumes", { ...newResume, baseId: resume.id, kind: "tailored" }],
    ] as const) {
      expect((await ben(method, path, body)).status, `${method} ${path}`).toBe(404);
    }
    await ben("DELETE", "data");
    expect((await ana<Workspace>("GET", "workspace")).data.resumes).toHaveLength(1);
  });

  it("adds example data once, and an export can be imported elsewhere", async () => {
    const call = await account("example@example.com");
    expect((await call("POST", "data/example")).data).toMatchObject({ resumes: 1, applications: 6 });
    expect((await call("POST", "data/example")).status).toBe(409);
    const exported = (await call<Workspace>("GET", "workspace")).data;
    const next = await account("import@example.com");
    expect((await next("POST", "data/import", exported)).status).toBe(200);
    const copy = (await next<Workspace>("GET", "workspace")).data;
    expect(copy.applications).toHaveLength(6);
    expect(copy.applications.every((a) => a.resumeId === copy.resumes[0]!.id)).toBe(true);
    expect((await next("POST", "data/import", { nope: true })).status).toBe(400);
  });
});

describe("tools", () => {
  it("needs an account to tailor or read files", async () => {
    const out = client();
    expect((await out("POST", "tailor", {})).status).toBe(401);
    expect((await out("POST", "extract", {})).status).toBe(401);
  });
  it("tailors without a key and reads an uploaded file", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const call = await account("tools@example.com");
    const tailored = await call("POST", "tailor", { resume: EXAMPLE_RESUME, jobDescription: EXAMPLE_JOB });
    expect(tailored.data).toMatchObject({ engine: "local" });
    expect((await call("POST", "tailor", { resume: "", jobDescription: "short" })).status).toBe(400);
    const form = new FormData();
    form.set("file", new File(["Hello resume"], "cv.txt"));
    expect((await call("POST", "extract", form)).data).toEqual({ text: "Hello resume" });
    vi.unstubAllEnvs();
  });
});

describe("planner, achievement bank and isolation", () => {
  it("keeps tasks and achievements to their owner", async () => {
    const ann = await account("ann-planner@example.com");
    const bob = await account("bob-planner@example.com");
    const job = (await ann<Application>("POST", "applications", newJob)).data;
    const task = (await ann<{ id: string }>("POST", "tasks", { title: "Prepare", applicationId: job.id, dueOn: "2026-05-01" })).data;
    expect((await ann("POST", "bullets", { items: [{ text: "Built a thing" }, { text: "built a THING" }] })).data).toMatchObject({ added: 1, skipped: 1 });
    const mine = (await ann<Workspace>("GET", "workspace")).data;
    expect(mine.tasks).toHaveLength(1);
    expect(mine.bullets).toHaveLength(1);
    expect((await bob<Workspace>("GET", "workspace")).data.tasks).toEqual([]);
    expect((await bob("GET", "history")).data).toEqual([]);
    expect((await bob("PATCH", `tasks/${task.id}`, { done: true })).status).toBe(404);
    expect((await bob("DELETE", `tasks/${task.id}`)).status).toBe(404);
    expect((await bob("PATCH", `bullets/${mine.bullets[0]!.id}`, { text: "x" })).status).toBe(404);
    expect((await bob("DELETE", `bullets/${mine.bullets[0]!.id}`)).status).toBe(404);
    expect((await bob("POST", "tasks", { title: "Sneak", applicationId: job.id })).status).toBe(404);
    expect((await ann<{ done: boolean }>("PATCH", `tasks/${task.id}`, { done: true })).data.done).toBe(true);
    expect((await ann("POST", "tasks", { title: "  " })).status).toBe(400);
    expect((await ann("POST", "bullets", { items: [] })).status).toBe(400);
    // Deleting the application takes its tasks with it.
    await ann("DELETE", `applications/${job.id}`);
    expect((await ann<Workspace>("GET", "workspace")).data.tasks).toEqual([]);
  });

  it("saves a weekly goal without touching the rest of the profile", async () => {
    const call = await account("goal@example.com");
    expect((await call<{ user: unknown }>("PATCH", "me", { weeklyGoal: 7 })).data.user).toMatchObject({ weeklyGoal: 7, name: "Test Person" });
    expect((await call("PATCH", "me", { weeklyGoal: 0 })).status).toBe(400);
  });

  it("promotes another base resume when the main one is deleted, and keeps the job title private on a shared link", async () => {
    const call = await account("primary@example.com");
    const first = (await call<Resume>("POST", "resumes", newResume)).data;
    await call("POST", "resumes", { ...newResume, title: "Second" });
    await call("DELETE", `resumes/${first.id}`);
    const [left] = (await call<Workspace>("GET", "workspace")).data.resumes;
    expect(left!.isPrimary).toBe(true);
    await call("PATCH", `resumes/${left!.id}`, { title: "Secret Company - Developer" });
    const shared = (await call<Resume>("POST", `resumes/${left!.id}/share`, { on: true })).data;
    const view = (await client()<{ title: string }>("GET", `share/${shared.shareToken}`)).data;
    expect(view.title).toBe("Alex Rivera");
    expect(JSON.stringify(view)).not.toContain("Secret Company");
  });

  it("drops NUL characters instead of failing", async () => {
    const call = await account("nul@example.com");
    const made = await call<Resume>("POST", "resumes", { title: "A\u0000B", content: "Name\u0000" });
    expect(made.status).toBe(200);
    expect(made.data.title).toBe("AB");
  });

  it("upgrades a version 1 database in place", async () => {
    const old = await migrate(await connectPglite());
    await old.query("drop table resume_tailor.tasks, resume_tailor.bullets");
    await old.query("alter table resume_tailor.users drop column weekly_goal");
    await old.query("update resume_tailor.meta set version = 1");
    await old.query("insert into resume_tailor.users (id, email, name, password_hash) values (gen_random_uuid(), 'v1@example.com', 'V', 'x')");
    await migrate(old);
    expect((await old.query("select weekly_goal from resume_tailor.users"))[0]).toEqual({ weekly_goal: 5 });
    expect(await old.query("select * from resume_tailor.tasks")).toEqual([]);
    await old.close();
  }, 60_000);
});
