import Link from "next/link";
import { getStaffContext } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, staff } = await getStaffContext();

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className="text-xl font-bold tracking-tight">
          Табло на поддръжката
        </Link>
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="hidden sm:inline">{user?.email}</span>
          <form action="/auth/signout" method="post">
            <button className="btn-ghost">Изход</button>
          </form>
        </div>
      </div>
      {staff ? (
        children
      ) : (
        <div className="card p-6 text-slate-600">
          <h2 className="mb-1 font-semibold text-slate-900">Нямате достъп</h2>
          Профилът ви не е одобрен като служител по поддръжка. Свържете се с администратора.
        </div>
      )}
    </div>
  );
}
