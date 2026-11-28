import "server-only";
import { headers } from "next/headers";
import { auth } from "./auth";

export type Staff = { id: string; email: string; name: string; role: string };

/**
 * The signed-in support staff member, or null. Sign-up is disabled, so every
 * Better Auth user is an approved staff account. Call this in every server
 * component / route handler that returns staff data – the proxy only redirects.
 */
export async function getStaff(): Promise<Staff | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;
  const u = session.user as typeof session.user & { role?: string | null };
  return { id: u.id, email: u.email, name: u.name, role: u.role ?? "agent" };
}
