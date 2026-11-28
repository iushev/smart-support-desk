import "server-only";
import { Pool, types } from "pg";

// Return values in the same shape the UI already uses (it was written against PostgREST JSON):
// numeric -> number, timestamptz/date -> ISO strings.
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
types.setTypeParser(1184, (v) => (v === null ? null : new Date(v).toISOString())); // timestamptz
types.setTypeParser(1082, (v) => v); // date stays "YYYY-MM-DD"

// One pool per server process. Connects as the least-privileged `app_user` role
// (see selfhost/db/init/04_grants.sql). Nothing connects until the first query,
// so importing this during `next build` is safe.
const globalForPool = globalThis as unknown as { __hometechPool?: Pool };

export const pool =
  globalForPool.__hometechPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") globalForPool.__hometechPool = pool;
