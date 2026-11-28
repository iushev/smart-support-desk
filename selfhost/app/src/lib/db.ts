import "server-only";
import { Pool, types } from "pg";

// Only types the auth library never uses are changed globally: numeric -> number and
// date -> "YYYY-MM-DD". timestamptz stays a Date (Better Auth compares session.expiresAt
// with `new Date()`); ticket timestamps are turned into ISO strings in tickets-repo.ts.
types.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
types.setTypeParser(1082, (v) => v); // date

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
