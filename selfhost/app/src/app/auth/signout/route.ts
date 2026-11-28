import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  const res = await auth.api.signOut({ headers: await headers(), asResponse: true });
  const redirect = NextResponse.redirect(new URL("/login", request.url), { status: 303 });
  // Forward the cookie-clearing headers from Better Auth.
  res.headers.getSetCookie().forEach((c) => redirect.headers.append("set-cookie", c));
  return redirect;
}
