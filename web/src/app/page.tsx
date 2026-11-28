import { SupportForm } from "@/components/SupportForm";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Как можем да помогнем?</h1>
        <p className="text-slate-600">
          Изпратете запитване за поръчка, доставка, връщане, гаранция или технически проблем. Ще получите номер на
          запитването веднага, а отговора – по имейл.
        </p>
      </div>
      <SupportForm />
    </main>
  );
}
