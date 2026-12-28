import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import type { Db } from "./db";

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new HttpError(status, message);
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, salt, key] = stored.split("$");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  return timingSafeEqual(await scryptAsync(password, Buffer.from(salt, "base64"), expected.length), expected);
}

export const newToken = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Fixed window counter kept in Postgres, so it holds across serverless instances. */
export async function rateLimit(db: Db, key: string, limit: number, seconds: number) {
  const [row] = await db.query<{ count: number }>(
    `insert into resume_tailor.rate_limits as r (key, count, reset_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set
       count = case when r.reset_at < now() then 1 else r.count + 1 end,
       reset_at = case when r.reset_at < now() then excluded.reset_at else r.reset_at end
     returning count`,
    [key, seconds],
  );
  if (row!.count > limit) fail(429, "Too many attempts. Wait a few minutes and try again.");
}

export function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  // Messages written by us read on their own; zod's generic ones need the field name.
  const generic = /^(invalid|too |unrecognized)/i.test(issue.message);
  return fail(400, generic ? `Check the ${String(issue.path[0] ?? "request")} field.` : issue.message);
}

export const uuid = (value: string, label: string) =>
  /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value) ? value : fail(404, `${label} was not found.`);
