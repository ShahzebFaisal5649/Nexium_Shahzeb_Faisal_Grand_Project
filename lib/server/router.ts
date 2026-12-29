import type { Db } from "./db";
import { getDb } from "./db";
import { HttpError, hashToken } from "./http";
import { authRoutes } from "./auth";
import { dataRoutes } from "./data";
import { toolRoutes } from "./tools";

export interface Context {
  db: Db;
  /** Empty for signed-out callers of public routes. */
  userId: string;
  token: string;
  ip: string;
  params: Record<string, string>;
  body: unknown;
  request: Request;
  setSession(token: string, maxAge: number): void;
}

export interface Route {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  public?: boolean;
  /** The handler reads the raw request itself (file uploads). */
  raw?: boolean;
  handler(ctx: Context): Promise<unknown>;
}

const COOKIE = "rt_session";
export const CLIENT_HEADER = "resume-tailor";
const MAX_JSON = 6 * 1024 * 1024;

let table: { route: Route; regex: RegExp; keys: string[] }[] | undefined;
const routes = () =>
  (table ??= [...authRoutes, ...dataRoutes, ...toolRoutes].map((route) => ({
    route,
    keys: [...route.path.matchAll(/:(\w+)/g)].map((m) => m[1]!),
    regex: new RegExp(`^${route.path.replace(/:\w+/g, "([^/]+)")}$`),
  })));

const readCookie = (header: string) =>
  header.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";

const json = (status: number, data: unknown, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function handle(request: Request, db?: Db | null): Promise<Response> {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
    let found: { route: Route; params: Record<string, string> } | undefined;
    for (const { route, regex, keys } of routes()) {
      const match = route.method === request.method && regex.exec(path);
      if (match) {
        found = { route, params: Object.fromEntries(keys.map((k, i) => [k, match[i + 1]!])) };
        break;
      }
    }
    if (!found) return json(404, { error: "Not found." });

    const headers = request.headers;
    if (request.method !== "GET") {
      // Cross-site pages can neither set this header nor share our origin.
      const origin = headers.get("origin");
      const host = headers.get("x-forwarded-host") ?? headers.get("host");
      let originHost = host;
      if (origin) {
        try {
          originHost = new URL(origin).host;
        } catch {
          originHost = "";
        }
      }
      if (originHost !== host || headers.get("x-requested-with") !== CLIENT_HEADER) {
        return json(403, { error: "Cross-site requests are not allowed." });
      }
    }

    const database = db === undefined ? await getDb() : db;
    if (!database) return json(503, { error: "Accounts are not available because the database is not connected." });

    const token = readCookie(headers.get("cookie") ?? "");
    let userId = "";
    if (token) {
      const [session] = await database.query<{ user_id: string }>(
        "select user_id from resume_tailor.sessions where token_hash = $1 and expires_at > now()",
        [hashToken(token)],
      );
      userId = session?.user_id ?? "";
    }
    if (!found.route.public && !userId) return json(401, { error: "Sign in to continue." });

    let body: unknown = {};
    if (!found.route.raw && request.method !== "GET") {
      if (Number(headers.get("content-length") ?? 0) > MAX_JSON) return json(413, { error: "Request too large." });
      const text = await request.text();
      if (text.length > MAX_JSON) return json(413, { error: "Request too large." });
      try {
        // Postgres cannot store the NUL character, so it is dropped here rather than failing later.
        body = text ? JSON.parse(text, (_, v) => (typeof v === "string" ? v.replaceAll("\u0000", "") : v)) : {};
      } catch {
        return json(400, { error: "The request was not valid JSON." });
      }
    }

    let cookie = "";
    const secure = url.protocol === "https:" || headers.get("x-forwarded-proto") === "https" ? "; Secure" : "";
    const data = await found.route.handler({
      db: database,
      userId,
      token,
      // Vercel sets these itself, so a caller cannot choose them.
      ip: (headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0] ?? "local").trim(),
      params: found.params,
      body,
      request,
      setSession(value, maxAge) {
        cookie = `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
      },
    });
    return json(200, data, cookie ? { "Set-Cookie": cookie } : {});
  } catch (error) {
    if (error instanceof HttpError) return json(error.status, { error: error.message });
    console.error("API error:", error instanceof Error ? error.message : error);
    return json(500, { error: "Something went wrong on our side. Please try again." });
  }
}
