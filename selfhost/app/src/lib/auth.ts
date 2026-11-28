import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { pool } from "./db";

// Staff login. Public sign-up is disabled: every account is an approved support
// staff member created with `node scripts/create-staff.mjs` (see selfhost/README.md).
export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : [],
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "agent", input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 8, // one working day
    updateAge: 60 * 60,
  },
  rateLimit: { enabled: true, window: 60, max: 20 },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
