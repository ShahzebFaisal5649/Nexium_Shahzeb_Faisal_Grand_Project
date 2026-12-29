// Resumes, tailored versions, cover letters and applications. Every query is scoped to the caller.
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { exampleData } from "../example";
import { LIMITS, STATUSES, TEMPLATES, type Application, type Bullet, type HistoryEvent, type Letter, type Resume, type ResumeVersion, type Task } from "../types";
import { safeUrl } from "../url";
import type { Query } from "./db";
import { fail, newToken, parse, rateLimit, uuid } from "./http";
import type { Context, Route } from "./router";

const RESUME = `id, title, content, kind, base_id as "baseId", role, company, job_description as "jobDescription",
  score_before as "scoreBefore", score_after as "scoreAfter", template, is_primary as "isPrimary",
  share_token as "shareToken", share_expires_at as "shareExpiresAt", share_views as "shareViews",
  share_viewed_at as "shareViewedAt", created_at as "createdAt", updated_at as "updatedAt"`;
const LETTER = `id, title, content, application_id as "applicationId", created_at as "createdAt", updated_at as "updatedAt"`;
const APPLICATION = `id, company, role, status, match_score as "matchScore", resume_id as "resumeId",
  job_description as "jobDescription", job_url as "jobUrl", location, salary, contact, notes,
  applied_on as "appliedOn", follow_up_on as "followUpOn", interview_at as "interviewAt", prep, offer,
  created_at as "createdAt", updated_at as "updatedAt"`;

const TASK = `id, application_id as "applicationId", title, due_on as "dueOn", done, created_at as "createdAt", updated_at as "updatedAt"`;
const BULLET = `id, text, tag, created_at as "createdAt", updated_at as "updatedAt"`;

const title = z.string().trim().min(1, "Give it a title.").max(LIMITS.title, "That title is too long.");
const short = z.string().trim().max(LIMITS.title, "That text is too long.");
const content = z.string().trim().min(1, "Add some text first.").max(LIMITS.resume, "The resume is too long.");
const job = z.string().trim().max(LIMITS.jobDescription, "The job description is too long.");
const score = z.number().int().min(0).max(100).nullable();
const day = z.iso.date("That date is not valid.").nullable();
const link = z
  .string()
  .trim()
  .max(LIMITS.url, "That link is too long.")
  .refine((v) => !v || safeUrl(v), "The link must start with http:// or https://.")
  .transform((v) => (v ? safeUrl(v) : ""));

const resumeFields = {
  title,
  content,
  kind: z.enum(["base", "tailored"]).default("base"),
  baseId: z.uuid().nullable().default(null),
  role: short.default(""),
  company: short.default(""),
  jobDescription: job.default(""),
  scoreBefore: score.default(null),
  scoreAfter: score.default(null),
  template: z.enum(TEMPLATES).default("classic"),
};
const newResume = z.object(resumeFields);
const resumePatch = z
  .object({ title, content, template: z.enum(TEMPLATES), isPrimary: z.boolean() })
  .partial();

const letterFields = {
  title,
  content: z.string().trim().min(1, "Add some text first.").max(LIMITS.letter, "The letter is too long."),
  applicationId: z.uuid().nullable(),
};
const newLetter = z.object({ ...letterFields, applicationId: letterFields.applicationId.default(null) });

const money = z.number().int("Use whole amounts.").min(0, "Amounts cannot be negative.").max(1_000_000_000, "That amount is too large.").nullable();
const offer = z
  .object({
    currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three letter currency code, such as USD."),
    base: money,
    bonus: money,
    leaveDays: z.number().int().min(0).max(366, "Leave days must be 366 or fewer.").nullable(),
    startOn: day,
    replyBy: day,
    note: z.string().trim().max(1000, "That note is too long."),
  })
  .nullable();

const applicationFields = {
  offer,
  company: title.describe("company"),
  role: title,
  status: z.enum(STATUSES),
  matchScore: score,
  resumeId: z.uuid().nullable(),
  jobDescription: job,
  jobUrl: link,
  location: short,
  salary: short,
  contact: short,
  notes: z.string().trim().max(LIMITS.notes, "Those notes are too long."),
  appliedOn: day,
  followUpOn: day,
  interviewAt: z.iso.datetime({ offset: true, message: "That date and time is not valid." }).nullable(),
  prep: z
    .record(z.string().max(300), z.string().max(2000))
    .refine((v) => Object.keys(v).length <= 60, "Too many preparation notes."),
};
const newApplication = z.object({
  ...applicationFields,
  company: z.string().trim().min(1, "Enter the company.").max(LIMITS.title),
  role: z.string().trim().min(1, "Enter the role.").max(LIMITS.title),
  status: applicationFields.status.default("saved"),
  matchScore: score.default(null),
  resumeId: applicationFields.resumeId.default(null),
  jobDescription: job.default(""),
  jobUrl: link.default(""),
  location: short.default(""),
  salary: short.default(""),
  contact: short.default(""),
  notes: applicationFields.notes.default(""),
  appliedOn: day.default(null),
  followUpOn: day.default(null),
  interviewAt: applicationFields.interviewAt.default(null),
  prep: applicationFields.prep.default({}),
  offer: offer.default(null),
});
const applicationPatch = z.object(applicationFields).partial();

const taskFields = {
  title: z.string().trim().min(1, "Write the task first.").max(LIMITS.taskTitle, "That task is too long."),
  dueOn: day,
  done: z.boolean(),
  applicationId: z.uuid().nullable(),
};
const newTask = z.object({
  ...taskFields,
  dueOn: day.default(null),
  done: z.boolean().default(false),
  applicationId: taskFields.applicationId.default(null),
});
const bulletFields = {
  text: z.string().trim().min(1, "Write the achievement first.").max(LIMITS.bullet, "Keep it under 300 characters."),
  tag: z.string().trim().max(40, "That label is too long."),
};
const newBullet = z.object({ ...bulletFields, tag: bulletFields.tag.default("") });

const COLUMN: Record<string, string> = {
  baseId: "base_id", jobDescription: "job_description", scoreBefore: "score_before", scoreAfter: "score_after",
  isPrimary: "is_primary", shareExpiresAt: "share_expires_at", shareViews: "share_views", shareViewedAt: "share_viewed_at", applicationId: "application_id", matchScore: "match_score", resumeId: "resume_id",
  jobUrl: "job_url", dueOn: "due_on", appliedOn: "applied_on", followUpOn: "follow_up_on", interviewAt: "interview_at",
};
/** Column names come only from our own schemas, never from the request. */
const columns = (input: object) =>
  Object.entries(input)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({ column: COLUMN[key] ?? key, value: (key === "prep" || key === "offer") && value !== null ? JSON.stringify(value) : value }));

async function insert<T>(q: Query, table: string, userId: string, input: object, returning: string) {
  const cols = columns(input);
  const [row] = await q<T>(
    `insert into resume_tailor.${table} (id, user_id, ${cols.map((c) => c.column).join(", ")})
     values ($1, $2, ${cols.map((_, i) => `$${i + 3}`).join(", ")}) returning ${returning}`,
    [randomUUID(), userId, ...cols.map((c) => c.value)],
  );
  return row!;
}

async function update<T>(q: Query, table: string, userId: string, id: string, input: object, returning: string) {
  const cols = columns(input);
  if (!cols.length) fail(400, "Nothing to change.");
  const [row] = await q<T>(
    `update resume_tailor.${table} set ${cols.map((c, i) => `${c.column} = $${i + 3}`).join(", ")}, updated_at = now()
     where id = $1 and user_id = $2 returning ${returning}`,
    [id, userId, ...cols.map((c) => c.value)],
  );
  return row ?? fail(404, "It was not found.");
}

async function own(q: Query, table: "resumes" | "applications" | "letters" | "tasks" | "bullets", userId: string, id: string, label: string) {
  const [row] = await q(`select id from resume_tailor.${table} where id = $1 and user_id = $2`, [uuid(id, label), userId]);
  if (!row) fail(404, `${label} was not found.`);
}

/** A link to another row must point at one of the caller's own. */
async function checkLinks(ctx: Context, input: { baseId?: string | null; resumeId?: string | null; applicationId?: string | null }) {
  const q = ctx.db.query;
  if (input.baseId) await own(q, "resumes", ctx.userId, input.baseId, "Resume");
  if (input.resumeId) await own(q, "resumes", ctx.userId, input.resumeId, "Resume");
  if (input.applicationId) await own(q, "applications", ctx.userId, input.applicationId, "Application");
}

async function room(q: Query, table: string, userId: string, limit: number, adding = 1) {
  const [row] = await q<{ n: number }>(`select count(*)::int as n from resume_tailor.${table} where user_id = $1`, [userId]);
  if (row!.n + adding > limit) fail(409, `You can keep up to ${limit} ${table}. Delete some first.`);
}

const event = (q: Query, applicationId: string, kind: string, text: string) =>
  q("insert into resume_tailor.application_events (id, application_id, kind, text) values ($1, $2, $3, $4)", [
    randomUUID(), applicationId, kind, text,
  ]);

const today = () => new Date().toISOString().slice(0, 10);

async function createApplication(q: Query, userId: string, input: z.output<typeof newApplication>) {
  const appliedOn = input.appliedOn ?? (input.status === "applied" ? today() : null);
  const row = await insert<Application>(q, "applications", userId, { ...input, appliedOn }, APPLICATION);
  await event(q, row.id, "created", `Added as ${input.status}`);
  return row;
}

export async function workspace(q: Query, userId: string) {
  const list = <T>(table: string, cols: string) =>
    q<T>(`select ${cols} from resume_tailor.${table} where user_id = $1 order by updated_at desc, id`, [userId]);
  return {
    resumes: await list<Resume>("resumes", RESUME),
    letters: await list<Letter>("letters", LETTER),
    applications: await list<Application>("applications", APPLICATION),
    tasks: await q<Task>(
      `select ${TASK} from resume_tailor.tasks where user_id = $1 order by done, due_on nulls last, created_at, id`,
      [userId],
    ),
    bullets: await list<Bullet>("bullets", BULLET),
  };
}

const backup = z.object({
  resumes: z.array(z.object({ ...resumeFields, id: z.string().max(64) })).max(LIMITS.resumesPerUser),
  applications: z
    .array(newApplication.extend({ id: z.string().max(64).optional(), resumeId: z.string().max(64).nullable().default(null) }))
    .max(LIMITS.applicationsPerUser),
  letters: z
    .array(z.object({ ...letterFields, applicationId: z.string().max(64).nullable().default(null) }))
    .max(LIMITS.lettersPerUser)
    .default([]),
  tasks: z
    .array(newTask.extend({ applicationId: z.string().max(64).nullable().default(null) }))
    .max(LIMITS.tasksPerUser)
    .default([]),
  bullets: z.array(newBullet).max(LIMITS.bulletsPerUser).default([]),
});

/** With no main resume (after a delete or an import), the most recently edited base resume takes the role. */
const ensurePrimary = (q: Query, userId: string) =>
  q(
    `update resume_tailor.resumes set is_primary = true where id =
     (select id from resume_tailor.resumes where user_id = $1 and kind = 'base' order by updated_at desc, id limit 1)
     and not exists (select 1 from resume_tailor.resumes where user_id = $1 and is_primary)`,
    [userId],
  );

async function importData(ctx: Context, data: z.output<typeof backup>) {
  await ctx.db.tx(async (q) => {
    await room(q, "resumes", ctx.userId, LIMITS.resumesPerUser, data.resumes.length);
    await room(q, "applications", ctx.userId, LIMITS.applicationsPerUser, data.applications.length);
    await room(q, "letters", ctx.userId, LIMITS.lettersPerUser, data.letters.length);
    const resumeIds = new Map<string, string>();
    // Base resumes first, so versions can point at them.
    for (const { id, baseId, ...resume } of [...data.resumes].sort((a, b) => a.kind.localeCompare(b.kind))) {
      const row = await insert<Resume>(q, "resumes", ctx.userId, { ...resume, baseId: resumeIds.get(baseId ?? "") ?? null }, "id");
      resumeIds.set(id, row.id);
    }
    const applicationIds = new Map<string, string>();
    for (const { id, resumeId, ...application } of data.applications) {
      const row = await createApplication(q, ctx.userId, { ...application, resumeId: resumeIds.get(resumeId ?? "") ?? null });
      if (id) applicationIds.set(id, row.id);
    }
    for (const { applicationId, ...letter } of data.letters) {
      await insert(q, "letters", ctx.userId, { ...letter, applicationId: applicationIds.get(applicationId ?? "") ?? null }, "id");
    }
    await room(q, "tasks", ctx.userId, LIMITS.tasksPerUser, data.tasks.length);
    await room(q, "bullets", ctx.userId, LIMITS.bulletsPerUser, data.bullets.length);
    for (const { applicationId, ...task } of data.tasks) {
      await insert(q, "tasks", ctx.userId, { ...task, applicationId: applicationIds.get(applicationId ?? "") ?? null }, "id");
    }
    for (const bullet of data.bullets) await insert(q, "bullets", ctx.userId, bullet, "id");
    await ensurePrimary(q, ctx.userId);
  });
  return {
    resumes: data.resumes.length,
    applications: data.applications.length,
    letters: data.letters.length,
    tasks: data.tasks.length,
    bullets: data.bullets.length,
  };
}

export const dataRoutes: Route[] = [
  { method: "GET", path: "workspace", handler: (ctx) => workspace(ctx.db.query, ctx.userId) },

  {
    method: "POST",
    path: "resumes",
    async handler(ctx) {
      const input = parse(newResume, ctx.body);
      await checkLinks(ctx, input);
      await room(ctx.db.query, "resumes", ctx.userId, LIMITS.resumesPerUser);
      const [first] = await ctx.db.query("select 1 from resume_tailor.resumes where user_id = $1 and kind = 'base' limit 1", [ctx.userId]);
      return insert<Resume>(ctx.db.query, "resumes", ctx.userId, { ...input, isPrimary: !first && input.kind === "base" }, RESUME);
    },
  },
  {
    method: "PATCH",
    path: "resumes/:id",
    async handler(ctx) {
      const input = parse(resumePatch, ctx.body);
      const id = uuid(ctx.params.id!, "Resume");
      return ctx.db.tx(async (q) => {
        const [before] = await q<{ title: string; content: string }>(
          "select title, content from resume_tailor.resumes where id = $1 and user_id = $2 for update",
          [id, ctx.userId],
        );
        if (!before) fail(404, "Resume was not found.");
        if (input.content !== undefined && input.content !== before!.content) {
          await q("insert into resume_tailor.resume_versions (id, resume_id, title, content) values ($1, $2, $3, $4)", [
            randomUUID(), id, before!.title, before!.content,
          ]);
          await q(
            `delete from resume_tailor.resume_versions where resume_id = $1 and id not in
             (select id from resume_tailor.resume_versions where resume_id = $1 order by created_at desc limit $2)`,
            [id, LIMITS.versionsPerResume],
          );
        }
        if (input.isPrimary) await q("update resume_tailor.resumes set is_primary = false where user_id = $1", [ctx.userId]);
        return update<Resume>(q, "resumes", ctx.userId, id, input, RESUME);
      });
    },
  },
  {
    method: "DELETE",
    path: "resumes/:id",
    async handler(ctx) {
      await own(ctx.db.query, "resumes", ctx.userId, ctx.params.id!, "Resume");
      await ctx.db.query("delete from resume_tailor.resumes where id = $1 and user_id = $2", [ctx.params.id, ctx.userId]);
      await ensurePrimary(ctx.db.query, ctx.userId);
      return { ok: true };
    },
  },
  {
    method: "GET",
    path: "resumes/:id/versions",
    async handler(ctx) {
      await own(ctx.db.query, "resumes", ctx.userId, ctx.params.id!, "Resume");
      return ctx.db.query<ResumeVersion>(
        `select id, title, content, created_at as "createdAt" from resume_tailor.resume_versions
         where resume_id = $1 order by created_at desc`,
        [ctx.params.id],
      );
    },
  },
  {
    method: "POST",
    path: "resumes/:id/share",
    async handler(ctx) {
      await own(ctx.db.query, "resumes", ctx.userId, ctx.params.id!, "Resume");
      const { on, days } = parse(
        z.object({ on: z.boolean(), days: z.union([z.literal(7), z.literal(30), z.literal(90)]).nullable().default(null) }),
        ctx.body,
      );
      // A new link starts its count again.
      return update<Resume>(ctx.db.query, "resumes", ctx.userId, ctx.params.id!, {
        share_token: on ? newToken(18) : null,
        shareExpiresAt: on && days ? new Date(Date.now() + days * 86_400_000).toISOString() : null,
        shareViews: 0,
        shareViewedAt: null,
      }, RESUME);
    },
  },
  {
    method: "GET",
    path: "share/:token",
    public: true,
    async handler(ctx) {
      await rateLimit(ctx.db, `share:${ctx.ip}`, 120, 600);
      // Only the text of the resume is public: not its title (a tailored one names the job), scores or account details.
      const [row] = await ctx.db.query(
        `update resume_tailor.resumes set share_views = share_views + 1, share_viewed_at = now()
         where share_token = $1 and (share_expires_at is null or share_expires_at > now()) returning content, template`,
        [ctx.params.token],
      );
      if (!row) return fail(404, "This link is no longer shared.");
      const heading = String(row.content).split("\n").find((line) => line.trim())?.trim() ?? "Resume";
      return { ...row, title: heading.slice(0, LIMITS.title) };
    },
  },

  {
    method: "POST",
    path: "applications",
    async handler(ctx) {
      const input = parse(newApplication, ctx.body);
      await checkLinks(ctx, input);
      await room(ctx.db.query, "applications", ctx.userId, LIMITS.applicationsPerUser);
      return ctx.db.tx((q) => createApplication(q, ctx.userId, input));
    },
  },
  {
    method: "PATCH",
    path: "applications/:id",
    async handler(ctx) {
      const input = parse(applicationPatch, ctx.body);
      const id = uuid(ctx.params.id!, "Application");
      await checkLinks(ctx, { resumeId: input.resumeId });
      return ctx.db.tx(async (q) => {
        const [before] = await q<{ status: string; applied_on: string | null }>(
          "select status, applied_on from resume_tailor.applications where id = $1 and user_id = $2 for update",
          [id, ctx.userId],
        );
        if (!before) fail(404, "Application was not found.");
        const moved = input.status && input.status !== before!.status;
        if (moved) await event(q, id, "status", `Moved from ${before!.status} to ${input.status}`);
        const appliedOn = moved && input.status === "applied" && !before!.applied_on ? today() : input.appliedOn;
        return update<Application>(q, "applications", ctx.userId, id, { ...input, appliedOn }, APPLICATION);
      });
    },
  },
  {
    method: "DELETE",
    path: "applications/:id",
    async handler(ctx) {
      await own(ctx.db.query, "applications", ctx.userId, ctx.params.id!, "Application");
      await ctx.db.query("delete from resume_tailor.applications where id = $1 and user_id = $2", [ctx.params.id, ctx.userId]);
      return { ok: true };
    },
  },
  {
    method: "GET",
    path: "applications/:id/events",
    async handler(ctx) {
      await own(ctx.db.query, "applications", ctx.userId, ctx.params.id!, "Application");
      return ctx.db.query(
        `select id, kind, text, created_at as "createdAt" from resume_tailor.application_events
         where application_id = $1 order by created_at desc limit 100`,
        [ctx.params.id],
      );
    },
  },
  {
    method: "POST",
    path: "applications/:id/events",
    async handler(ctx) {
      await own(ctx.db.query, "applications", ctx.userId, ctx.params.id!, "Application");
      const { text } = parse(z.object({ text: z.string().trim().min(1, "Write the note first.").max(1000) }), ctx.body);
      await rateLimit(ctx.db, `events:${ctx.userId}`, 120, 3600);
      await event(ctx.db.query, ctx.params.id!, "note", text);
      return { ok: true };
    },
  },

  {
    method: "POST",
    path: "letters",
    async handler(ctx) {
      const input = parse(newLetter, ctx.body);
      await checkLinks(ctx, input);
      await room(ctx.db.query, "letters", ctx.userId, LIMITS.lettersPerUser);
      return insert<Letter>(ctx.db.query, "letters", ctx.userId, input, LETTER);
    },
  },
  {
    method: "PATCH",
    path: "letters/:id",
    async handler(ctx) {
      const input = parse(z.object(letterFields).partial(), ctx.body);
      await checkLinks(ctx, input);
      return update<Letter>(ctx.db.query, "letters", ctx.userId, uuid(ctx.params.id!, "Letter"), input, LETTER);
    },
  },
  {
    method: "DELETE",
    path: "letters/:id",
    async handler(ctx) {
      await own(ctx.db.query, "letters", ctx.userId, ctx.params.id!, "Letter");
      await ctx.db.query("delete from resume_tailor.letters where id = $1 and user_id = $2", [ctx.params.id, ctx.userId]);
      return { ok: true };
    },
  },

  {
    method: "POST",
    path: "tasks",
    async handler(ctx) {
      const input = parse(newTask, ctx.body);
      await checkLinks(ctx, input);
      await room(ctx.db.query, "tasks", ctx.userId, LIMITS.tasksPerUser);
      return insert<Task>(ctx.db.query, "tasks", ctx.userId, input, TASK);
    },
  },
  {
    method: "PATCH",
    path: "tasks/:id",
    async handler(ctx) {
      const input = parse(z.object(taskFields).partial(), ctx.body);
      await checkLinks(ctx, input);
      return update<Task>(ctx.db.query, "tasks", ctx.userId, uuid(ctx.params.id!, "Task"), input, TASK);
    },
  },
  {
    method: "DELETE",
    path: "tasks/:id",
    async handler(ctx) {
      await own(ctx.db.query, "tasks", ctx.userId, ctx.params.id!, "Task");
      await ctx.db.query("delete from resume_tailor.tasks where id = $1 and user_id = $2", [ctx.params.id, ctx.userId]);
      return { ok: true };
    },
  },

  {
    method: "POST",
    path: "bullets",
    async handler(ctx) {
      // One achievement, or a batch collected from a resume.
      const { items } = parse(z.object({ items: z.array(newBullet).min(1, "Nothing to add.").max(100) }), ctx.body);
      return ctx.db.tx(async (q) => {
        const saved = await q<{ text: string }>("select text from resume_tailor.bullets where user_id = $1", [ctx.userId]);
        const seen = new Set(saved.map((b) => b.text.toLowerCase()));
        const fresh = items.filter((b) => !seen.has(b.text.toLowerCase()) && !!seen.add(b.text.toLowerCase()));
        await room(q, "bullets", ctx.userId, LIMITS.bulletsPerUser, fresh.length);
        for (const bullet of fresh) await insert(q, "bullets", ctx.userId, bullet, "id");
        return { added: fresh.length, skipped: items.length - fresh.length };
      });
    },
  },
  {
    method: "PATCH",
    path: "bullets/:id",
    async handler(ctx) {
      const input = parse(z.object(bulletFields).partial(), ctx.body);
      return update<Bullet>(ctx.db.query, "bullets", ctx.userId, uuid(ctx.params.id!, "Achievement"), input, BULLET);
    },
  },
  {
    method: "DELETE",
    path: "bullets/:id",
    async handler(ctx) {
      await own(ctx.db.query, "bullets", ctx.userId, ctx.params.id!, "Achievement");
      await ctx.db.query("delete from resume_tailor.bullets where id = $1 and user_id = $2", [ctx.params.id, ctx.userId]);
      return { ok: true };
    },
  },
  {
    method: "GET",
    path: "history",
    handler: (ctx) =>
      ctx.db.query<HistoryEvent>(
        `select e.application_id as "applicationId", e.kind, e.text, e.created_at as "createdAt"
         from resume_tailor.application_events e join resume_tailor.applications a on a.id = e.application_id
         where a.user_id = $1 and e.kind <> 'note' order by e.created_at limit 5000`,
        [ctx.userId],
      ),
  },

  {
    method: "POST",
    path: "data/import",
    async handler(ctx) {
      await rateLimit(ctx.db, `import:${ctx.userId}`, 10, 3600);
      const data = backup.safeParse(ctx.body);
      if (!data.success) fail(400, "That file is not a Resume Tailor export.");
      return importData(ctx, data.data!);
    },
  },
  {
    method: "POST",
    path: "data/example",
    async handler(ctx) {
      const [any] = await ctx.db.query(
        `select 1 from resume_tailor.resumes where user_id = $1
         union all select 1 from resume_tailor.applications where user_id = $1 limit 1`,
        [ctx.userId],
      );
      if (any) fail(409, "Example data can only be added to an empty workspace.");
      const added = await importData(ctx, backup.parse(exampleData()));
      await ctx.db.query(
        `update resume_tailor.resumes set is_primary = true where id =
         (select id from resume_tailor.resumes where user_id = $1 and kind = 'base' limit 1)`,
        [ctx.userId],
      );
      return added;
    },
  },
  {
    method: "DELETE",
    path: "data",
    async handler(ctx) {
      await ctx.db.tx(async (q) => {
        for (const table of ["letters", "tasks", "bullets", "applications", "resumes"]) {
          await q(`delete from resume_tailor.${table} where user_id = $1`, [ctx.userId]);
        }
      });
      return { ok: true };
    },
  },
];
