import { randomUUID } from "node:crypto";
import { z } from "zod";
import { LIMITS, type User } from "../types";
import { fail, hashPassword, hashToken, newToken, parse, rateLimit, verifyPassword } from "./http";
import type { Route, Context } from "./router";

const SESSION_DAYS = 30;

export const USER_COLUMNS = `id, name, email, headline, recovery_hash is not null as "hasRecoveryCode",
  weekly_goal as "weeklyGoal",
  notices_seen_at as "noticesSeenAt", created_at as "createdAt"`;

const email = z.string().trim().toLowerCase().max(160).pipe(z.email("Enter a valid email address."));
const password = z
  .string()
  .min(8, "Use a password with at least 8 characters.")
  .max(128, "That password is too long.");
const name = z.string().trim().min(1, "Enter your name.").max(80, "That name is too long.");

async function startSession(ctx: Context, userId: string) {
  const token = newToken();
  await ctx.db.query(
    "insert into resume_tailor.sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))",
    [hashToken(token), userId, SESSION_DAYS],
  );
  await ctx.db.query("delete from resume_tailor.sessions where expires_at < now()");
  await ctx.db.query("delete from resume_tailor.rate_limits where reset_at < now() - interval '1 day'");
  ctx.setSession(token, SESSION_DAYS * 86_400);
}

const getUser = async (ctx: Context, id: string) =>
  (await ctx.db.query<User>(`select ${USER_COLUMNS} from resume_tailor.users where id = $1`, [id]))[0]!;

/** A new code replaces the old one. Only its hash is stored. */
async function newRecoveryCode(ctx: Context, userId: string) {
  const code = [...Buffer.from(newToken(12), "base64url")]
    .map((byte) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[byte % 32])
    .join("");
  await ctx.db.query("update resume_tailor.users set recovery_hash = $2 where id = $1", [userId, hashToken(code)]);
  return code.match(/.{1,4}/g)!.join(" ");
}

// A real hash to compare against when the email is unknown, so both failures take as long.
let decoy: Promise<string> | undefined;

export const authRoutes: Route[] = [
  {
    method: "POST",
    path: "auth/register",
    public: true,
    async handler(ctx) {
      await rateLimit(ctx.db, `register:${ctx.ip}`, 10, 3600);
      const input = parse(z.object({ name, email, password }), ctx.body);
      const id = randomUUID();
      const made = await ctx.db.query(
        `insert into resume_tailor.users (id, email, name, password_hash) values ($1, $2, $3, $4)
         on conflict (email) do nothing returning id`,
        [id, input.email, input.name, await hashPassword(input.password)],
      );
      if (!made.length) fail(409, "An account with that email already exists. Sign in instead.");
      await startSession(ctx, id);
      // Given at sign-up, so nobody has to remember to make one before they need it.
      const recoveryCode = await newRecoveryCode(ctx, id);
      return { user: await getUser(ctx, id), recoveryCode };
    },
  },
  {
    method: "POST",
    path: "auth/login",
    public: true,
    async handler(ctx) {
      const input = parse(z.object({ email, password: z.string().max(128) }), ctx.body);
      await rateLimit(ctx.db, `login:${ctx.ip}:${input.email}`, 8, 600);
      await rateLimit(ctx.db, `login-ip:${ctx.ip}`, 40, 600);
      const [found] = await ctx.db.query<{ id: string; password_hash: string }>(
        "select id, password_hash from resume_tailor.users where email = $1",
        [input.email],
      );
      decoy ??= hashPassword(newToken());
      const ok = await verifyPassword(input.password, found?.password_hash ?? (await decoy));
      if (!found || !ok) fail(401, "That email and password do not match.");
      await startSession(ctx, found!.id);
      return { user: await getUser(ctx, found!.id) };
    },
  },
  {
    method: "POST",
    path: "auth/recover",
    public: true,
    async handler(ctx) {
      const input = parse(z.object({ email, code: z.string().trim().min(1).max(64), password }), ctx.body);
      await rateLimit(ctx.db, `recover:${ctx.ip}`, 10, 3600);
      // One statement, so a code cannot be used twice. It is replaced by a new one.
      const [found] = await ctx.db.query<{ id: string }>(
        `update resume_tailor.users set password_hash = $3, recovery_hash = null
         where email = $1 and recovery_hash = $2 returning id`,
        [input.email, hashToken(input.code.replace(/\s/g, "").toUpperCase()), await hashPassword(input.password)],
      );
      if (!found) fail(401, "That email and recovery code do not match.");
      // Every other session ends with the old password.
      await ctx.db.query("delete from resume_tailor.sessions where user_id = $1", [found!.id]);
      await startSession(ctx, found!.id);
      const recoveryCode = await newRecoveryCode(ctx, found!.id);
      return { user: await getUser(ctx, found!.id), recoveryCode };
    },
  },
  {
    method: "POST",
    path: "auth/logout",
    public: true,
    async handler(ctx) {
      if (ctx.token) await ctx.db.query("delete from resume_tailor.sessions where token_hash = $1", [hashToken(ctx.token)]);
      ctx.setSession("", 0);
      return { ok: true };
    },
  },
  {
    method: "GET",
    path: "me",
    public: true,
    async handler(ctx) {
      return { user: ctx.userId ? await getUser(ctx, ctx.userId) : null };
    },
  },
  {
    method: "PATCH",
    path: "me",
    async handler(ctx) {
      const input = parse(
        z.object({ name, headline: z.string().trim().max(LIMITS.title), weeklyGoal: z.number().int().min(1).max(50) }).partial(),
        ctx.body,
      );
      await ctx.db.query(
        `update resume_tailor.users set name = coalesce($2, name), headline = coalesce($3, headline),
         weekly_goal = coalesce($4, weekly_goal) where id = $1`,
        [ctx.userId, input.name ?? null, input.headline ?? null, input.weeklyGoal ?? null],
      );
      return { user: await getUser(ctx, ctx.userId) };
    },
  },
  {
    method: "POST",
    path: "me/password",
    async handler(ctx) {
      const input = parse(z.object({ current: z.string().max(128), password }), ctx.body);
      await rateLimit(ctx.db, `password:${ctx.userId}`, 8, 600);
      const [row] = await ctx.db.query<{ password_hash: string }>(
        "select password_hash from resume_tailor.users where id = $1",
        [ctx.userId],
      );
      if (!(await verifyPassword(input.current, row!.password_hash))) fail(400, "Your current password is not right.");
      await ctx.db.query("update resume_tailor.users set password_hash = $2 where id = $1", [
        ctx.userId,
        await hashPassword(input.password),
      ]);
      await ctx.db.query("delete from resume_tailor.sessions where user_id = $1 and token_hash <> $2", [
        ctx.userId,
        hashToken(ctx.token),
      ]);
      return { ok: true };
    },
  },
  {
    method: "POST",
    path: "me/recovery-code",
    async handler(ctx) {
      await rateLimit(ctx.db, `recovery-code:${ctx.userId}`, 10, 3600);
      return { code: await newRecoveryCode(ctx, ctx.userId) };
    },
  },
  {
    method: "POST",
    path: "me/signout-others",
    async handler(ctx) {
      await ctx.db.query("delete from resume_tailor.sessions where user_id = $1 and token_hash <> $2", [
        ctx.userId,
        hashToken(ctx.token),
      ]);
      return { ok: true };
    },
  },
  {
    method: "POST",
    path: "me/notices-seen",
    async handler(ctx) {
      await ctx.db.query("update resume_tailor.users set notices_seen_at = now() where id = $1", [ctx.userId]);
      return { user: await getUser(ctx, ctx.userId) };
    },
  },
  {
    method: "DELETE",
    path: "me",
    async handler(ctx) {
      const input = parse(z.object({ password: z.string().max(128) }), ctx.body);
      await rateLimit(ctx.db, `delete:${ctx.userId}`, 8, 600);
      const [row] = await ctx.db.query<{ password_hash: string }>(
        "select password_hash from resume_tailor.users where id = $1",
        [ctx.userId],
      );
      if (!(await verifyPassword(input.password, row!.password_hash))) fail(400, "That password is not right.");
      await ctx.db.query("delete from resume_tailor.users where id = $1", [ctx.userId]);
      ctx.setSession("", 0);
      return { ok: true };
    },
  },
];
