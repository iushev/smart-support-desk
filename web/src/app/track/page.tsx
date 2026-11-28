import { TrackForm } from "./TrackForm";

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:py-12">
      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Проследи запитване</h1>
        <p className="text-slate-600">Въведете номера на запитването и имейла, с който сте го подали.</p>
      </div>
      <TrackForm initialTicket={t ?? ""} />
    </main>
  );
}
