// Runs the real migration in an in-process Postgres with a minimal stand-in for Supabase Auth.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BEN = "00000000-0000-0000-0000-00000000000b";
const db = new PGlite();

async function as(user: string | null, sql: string) {
  await db.exec(`reset role; set app.uid = '${user ?? ""}'; set role ${user ? "authenticated" : "anon"};`);
  return db.query<Record<string, unknown>>(sql);
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    insert into auth.users values ('${ANA}'), ('${BEN}');
  `);
  await db.exec(readFileSync(new URL("../supabase/migrations/0001_init.sql", import.meta.url), "utf8"));
}, 60_000);

describe("row level security", () => {
  let resumeId = "";

  it("lets a user work with their own rows", async () => {
    const made = await as(ANA, "insert into public.resumes (title, content) values ('Ana', 'x') returning id");
    resumeId = made.rows[0]!.id as string;
    expect((await as(ANA, "select * from public.resumes")).rows).toHaveLength(1);
  });
  it("hides them from other users and visitors", async () => {
    expect((await as(BEN, "select * from public.resumes")).rows).toHaveLength(0);
    expect((await as(BEN, "delete from public.resumes returning id")).rows).toHaveLength(0);
    await expect(as(null, "select * from public.resumes")).rejects.toThrow("permission denied");
  });
  it("stops writing as, or linking to, someone else", async () => {
    await expect(
      as(BEN, `insert into public.resumes (user_id, title, content) values ('${ANA}', 't', 'c')`),
    ).rejects.toThrow("row-level security");
    await expect(
      as(BEN, `insert into public.applications (company, role, resume_id) values ('c', 'r', '${resumeId}')`),
    ).rejects.toThrow("row-level security");
  });
  it("rejects script links", async () => {
    await expect(
      as(ANA, "insert into public.applications (company, role, job_url) values ('c', 'r', 'javascript:alert(1)')"),
    ).rejects.toThrow("check constraint");
  });
});
