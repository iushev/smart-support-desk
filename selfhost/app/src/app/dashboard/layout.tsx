import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/staff";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  // The proxy only checks that a session cookie exists; this is the real check.
  if (!staff) redirect("/login?next=/dashboard");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="text-xl font-bold tracking-tight">
          Табло на поддръжката
        </Link>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="hidden sm:inline">{staff.email}</span>
          <form action="/auth/signout" method="post">
            <button className="btn-ghost">Изход</button>
          </form>
        </div>
      </div>
      {children}
    </div>
  );
}
