// Offer terms, share links that expire and are counted, and follow-up messages.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { followUpMessage } from "@/lib/follow-up";
import { entries } from "@/lib/ics";
import { notices } from "@/lib/notices";
import { yearTotal } from "@/lib/offers";
import { connectPglite, migrate, type Db } from "@/lib/server/db";
import { handle } from "@/lib/server/router";
import type { Application, Resume, Workspace } from "@/lib/types";

let db: Db;
beforeAll(async () => {
  db = await migrate(await connectPglite());
}, 60_000);
afterAll(() => db.close());

let ips = 0;
function client() {
  let cookie = "";
  const ip = `10.1.0.${++ips}`;
  return async function call<T = Record<string, unknown>>(method: string, path: string, body?: unknown) {
    const response = await handle(
      new Request(`http://localhost/api/${path}`, {
        method,
        headers: { host: "localhost", "x-real-ip": ip, "x-requested-with": "resume-tailor", "content-type": "application/json", ...(cookie && { cookie }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      db,
    );
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    return { status: response.status, data: (await response.json()) as T & { error?: string } };
  };
}
async function account(email: string) {
  const call = client();
  await call("POST", "auth/register", { name: "Test Person", email, password: "correct horse" });
  return call;
}

const terms = { currency: "usd", base: 90000, bonus: null, leaveDays: 20, startOn: "2027-02-01", replyBy: "2027-01-10", note: "" };

describe("offer terms", () => {
  it("are saved, exported with the workspace and cleared", async () => {
    const call = await account("offer@example.com");
    const job = (await call<Application>("POST", "applications", { company: "Lumen", role: "Developer", status: "offer" })).data;
    expect(job.offer).toBeNull();
    const saved = (await call<Application>("PATCH", `applications/${job.id}`, { offer: terms })).data;
    expect(saved.offer).toEqual({ ...terms, currency: "USD" });
    // Changing something else leaves the terms alone.
    await call("PATCH", `applications/${job.id}`, { notes: "Call back" });
    expect((await call<Workspace>("GET", "workspace")).data.applications[0]!.offer?.base).toBe(90000);
    expect((await call<Application>("PATCH", `applications/${job.id}`, { offer: null })).data.offer).toBeNull();
  });

  it("rejects bad figures and other people's applications", async () => {
    const mine = await account("offer2@example.com");
    const other = await account("offer3@example.com");
    const job = (await mine<Application>("POST", "applications", { company: "Lumen", role: "Developer", status: "offer" })).data;
    for (const bad of [{ base: -1 }, { base: 1.5 }, { currency: "US" }, { leaveDays: 400 }, { replyBy: "soon" }]) {
      expect((await mine("PATCH", `applications/${job.id}`, { offer: { ...terms, ...bad } })).status).toBe(400);
    }
    expect((await other("PATCH", `applications/${job.id}`, { offer: terms })).status).toBe(404);
  });

  it("raise a reminder and a calendar entry for the reply date", () => {
    const job = { id: "a", company: "Lumen", role: "Developer", status: "offer", offer: { ...terms }, followUpOn: null, interviewAt: null } as unknown as Application;
    expect(notices([job], new Date("2027-01-05T09:00:00"))[0]?.title).toBe("Reply to Lumen");
    expect(notices([job], new Date("2026-12-01T09:00:00"))).toEqual([]);
    expect(entries([job], [])[0]).toMatchObject({ kind: "reply", at: "2027-01-10" });
    expect(yearTotal(job.offer)).toBe(90000);
    expect(yearTotal({ ...job.offer!, base: null })).toBeNull();
  });
});

describe("share links", () => {
  it("count openings, expire and start again when made anew", async () => {
    const call = await account("share@example.com");
    const made = (await call<Resume>("POST", "resumes", { title: "General", content: "Sam Lee\nSkills\nReact" })).data;
    const shared = (await call<Resume>("POST", `resumes/${made.id}/share`, { on: true, days: 7 })).data;
    expect(Date.parse(shared.shareExpiresAt!)).toBeGreaterThan(Date.now() + 6 * 86_400_000);
    const visitor = client();
    await visitor("GET", `share/${shared.shareToken}`);
    await visitor("GET", `share/${shared.shareToken}`);
    const seen = (await call<Workspace>("GET", "workspace")).data.resumes[0]!;
    expect(seen.shareViews).toBe(2);
    expect(seen.shareViewedAt).not.toBeNull();
    expect(seen.updatedAt).toBe(shared.updatedAt);

    await db.query("update resume_tailor.resumes set share_expires_at = now() - interval '1 minute' where id = $1", [made.id]);
    expect((await visitor("GET", `share/${shared.shareToken}`)).status).toBe(404);

    expect((await call("POST", `resumes/${made.id}/share`, { on: true, days: 3 })).status).toBe(400);
    const again = (await call<Resume>("POST", `resumes/${made.id}/share`, { on: true })).data;
    expect(again).toMatchObject({ shareViews: 0, shareExpiresAt: null, shareViewedAt: null });
  });
});

describe("follow-up messages", () => {
  const job = { company: "Lumen", role: "Developer", contact: "", appliedOn: "2026-12-01" } as unknown as Application;
  it("use only what is on the application", () => {
    const sent = followUpMessage("applied", job, "Alex Rivera");
    expect(sent.subject).toBe("Following up: Developer application");
    expect(sent.body).toContain("Hello,");
    expect(sent.body).toContain("1 December 2026");
    expect(sent.body.endsWith("Alex Rivera")).toBe(true);
    expect(followUpMessage("applied", { ...job, appliedOn: null }, "Alex").body).not.toContain(" on ");
    expect(followUpMessage("thanks", { ...job, contact: "Sara Khan" }, "Alex").body).toContain("Hello Sara Khan,");
  });
});
