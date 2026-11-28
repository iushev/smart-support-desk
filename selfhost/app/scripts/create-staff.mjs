#!/usr/bin/env node
// Creates (or resets the password of) a support staff account for the dashboard.
// Public sign-up is disabled, so this is the only way to add staff.
//
//   docker exec -it hometech-app node scripts/create-staff.mjs agent@example.com "Agent Name" [agent|manager]
//
// The password is read from the terminal without echo (or from STAFF_PASSWORD).
import { randomUUID } from "node:crypto";
import readline from "node:readline";
import pg from "pg";
import { hashPassword } from "better-auth/crypto";

const [email, name, role = "agent"] = process.argv.slice(2);
if (!email || !name || !["agent", "manager"].includes(role)) {
  console.error('Usage: node scripts/create-staff.mjs <email> "<name>" [agent|manager]');
  process.exit(1);
}

async function readPassword() {
  if (process.env.STAFF_PASSWORD) return process.env.STAFF_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => {
    if (s.includes("Password")) rl.output.write(s);
  };
  const pw = await new Promise((resolve) => rl.question("Password (min 12 chars): ", resolve));
  rl.close();
  process.stdout.write("\n");
  return pw;
}

const password = await readPassword();
if (!password || password.length < 12) {
  console.error("Password must be at least 12 characters.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("begin");
  const hash = await hashPassword(password);
  const existing = await client.query('select id from "user" where lower(email) = lower($1)', [email]);
  let userId = existing.rows[0]?.id;
  if (userId) {
    await client.query('update "user" set name = $2, role = $3, "updatedAt" = now() where id = $1', [userId, name, role]);
    const res = await client.query(
      `update "account" set password = $2, "updatedAt" = now() where "userId" = $1 and "providerId" = 'credential'`,
      [userId, hash],
    );
    if (res.rowCount === 0) {
      // user exists without a password login yet – add the credential account
      await client.query(
        `insert into "account" (id, "accountId", "providerId", "userId", password, "updatedAt")
         values ($1, $2, 'credential', $2, $3, now())`,
        [randomUUID(), userId, hash],
      );
    }
    console.log(`Updated staff account ${email} (${role}).`);
  } else {
    userId = randomUUID();
    await client.query(
      'insert into "user" (id, name, email, "emailVerified", role) values ($1, $2, lower($3), true, $4)',
      [userId, name, email, role],
    );
    await client.query(
      `insert into "account" (id, "accountId", "providerId", "userId", password, "updatedAt")
       values ($1, $2, 'credential', $2, $3, now())`,
      [randomUUID(), userId, hash],
    );
    console.log(`Created staff account ${email} (${role}).`);
  }
  await client.query("commit");
} catch (err) {
  await client.query("rollback");
  console.error("Failed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
