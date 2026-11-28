import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/dashboard") ? next : "/dashboard";
  return (
    <main className="mx-auto max-w-sm px-4 py-12">
      <h1 className="mb-1 text-2xl font-bold tracking-tight">Вход за служители</h1>
      <p className="mb-6 text-sm text-slate-600">Само за екипа по поддръжка на HomeTech.</p>
      <LoginForm next={safeNext} />
    </main>
  );
}
