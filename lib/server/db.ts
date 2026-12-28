// Postgres access: DATABASE_URL in production, an embedded PGlite for local work and tests.
// The database is shared with other apps, so every table lives in the "resume_tailor" schema and is
// written with that prefix: a pooled connection cannot rely on a session search_path.
import { SCHEMA, SCHEMA_VERSION } from "./schema";

export type Row = Record<string, unknown>;
export type Query = <T = Row>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Db {
  query: Query;
  tx<T>(fn: (query: Query) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const DATE = 1082, INT8 = 20, TIMESTAMPTZ = 1184;
const iso = (value: string) => new Date(value).toISOString();

async function connectPg(url: string): Promise<Db> {
  const pg = (await import("pg")).default;
  pg.types.setTypeParser(DATE, (v) => v);
  pg.types.setTypeParser(INT8, Number);
  pg.types.setTypeParser(TIMESTAMPTZ, iso);
  const local = /@(localhost|127\.0\.0\.1)/.test(url);
  const pool = new pg.Pool({
    connectionString: url,
    max: 3,
    ssl: local || /sslmode=/.test(url) ? undefined : { rejectUnauthorized: true },
  });
  const wrap =
    (client: { query: (sql: string, params: unknown[]) => Promise<{ rows: unknown[] }> }): Query =>
    async <T>(sql: string, params: unknown[] = []) =>
      (await client.query(sql, params)).rows as T[];
  return {
    query: wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(wrap(client));
        await client.query("commit");
        return out;
      } catch (error) {
        await client.query("rollback");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function connectPglite(dir?: string): Promise<Db> {
  // Built at run time so the production bundle never pulls PGlite in.
  const name = ["@electric-sql", "pglite"].join("/");
  const { PGlite } = (await import(/* webpackIgnore: true */ name)) as typeof import("@electric-sql/pglite");
  const db = new PGlite({ dataDir: dir, parsers: { [DATE]: (v: string) => v, [INT8]: Number, [TIMESTAMPTZ]: iso } });
  const wrap =
    (client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }> }): Query =>
    async <T>(sql: string, params: unknown[] = []) =>
      (await client.query(sql, params)).rows as T[];
  return {
    query: wrap(db),
    tx: (fn) => db.transaction((t) => fn(wrap(t))) as ReturnType<typeof fn>,
    close: () => db.close(),
  };
}

/** Creates the schema. Safe on every cold start: usually one query, with a lock against two creators. */
export async function migrate(db: Db): Promise<Db> {
  const [found] = await db.query<{ ok: boolean }>("select to_regclass('resume_tailor.meta') is not null as ok");
  if (found?.ok) {
    const [row] = await db.query<{ version: number }>("select version from resume_tailor.meta");
    if ((row?.version ?? 0) >= SCHEMA_VERSION) return db;
  }
  await db.tx(async (q) => {
    await q("select pg_advisory_xact_lock(72700431)");
    for (const statement of SCHEMA) await q(statement);
    await q(
      "insert into resume_tailor.meta (id, version) values (1, $1) on conflict (id) do update set version = excluded.version",
      [SCHEMA_VERSION],
    );
  });
  return db;
}

// Kept on globalThis so the dev server's module reloads do not open a second database.
const store = globalThis as unknown as { resumeTailorDb?: Promise<Db | null> };

export function getDb(): Promise<Db | null> {
  store.resumeTailorDb ??= (async () => {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (url) return migrate(await connectPg(url));
    const dir = process.env.PGLITE_DIR;
    // A deployment without a database must fail loudly, never fall back to local storage.
    if (process.env.VERCEL || (process.env.NODE_ENV === "production" && !dir)) return null;
    return migrate(await connectPglite(dir || ".data/pglite"));
  })().catch((error) => {
    store.resumeTailorDb = undefined;
    throw error;
  });
  return store.resumeTailorDb;
}
