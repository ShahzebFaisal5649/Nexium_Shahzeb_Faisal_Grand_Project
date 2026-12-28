// Shared request guards for the API routes (server only).
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";
import { createRateLimiter } from "./rate-limit";

const limiter = createRateLimiter(15, 60_000);

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Returns an error response when the request must be refused, otherwise null. */
export async function guard(request: Request, route: string): Promise<Response | null> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {}
    if (originHost !== host) return fail(403, "Cross-site requests are not allowed.");
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!limiter(`${route}:${ip}`)) return fail(429, "Too many requests. Wait a minute and try again.");

  const config = supabaseConfig();
  if (config) {
    const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return fail(401, "Sign in to use this.");
    const client = createClient(config.url, config.anonKey, { auth: { persistSession: false } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return fail(401, "Your session has expired. Sign in again.");
  }
  return null;
}
