"use client";

import { useState } from "react";
import { trackSchema, fieldErrors, type FieldErrors } from "@/lib/validation";
import { Field } from "@/components/Field";
import { formatDateTime } from "@/lib/tickets";

type Result = { ticketNumber: string; createdAt: string; statusLabel: string; reply: string | null };

export function TrackForm({ initialTicket }: { initialTicket: string }) {
  const [ticketNumber, setTicketNumber] = useState(initialTicket);
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setResult(null);
    const parsed = trackSchema.safeParse({ ticketNumber, email });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.message ?? "Възникна грешка. Моля, опитайте отново.");
        return;
      }
      setResult(data);
    } catch {
      setFormError("Няма връзка със сървъра. Опитайте отново.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} noValidate className="card space-y-4 p-5 sm:p-6">
        {formError && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {formError}
          </div>
        )}
        <Field id="ticketNumber" label="Номер на запитване" error={errors.ticketNumber} hint="Например T-1001">
          {(a) => (
            <input
              {...a}
              className="field font-mono uppercase"
              value={ticketNumber}
              onChange={(e) => setTicketNumber(e.target.value)}
            />
          )}
        </Field>
        <Field id="email" label="Имейл" error={errors.email}>
          {(a) => (
            <input
              {...a}
              className="field"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <button className="btn w-full py-3" disabled={loading}>
          {loading ? "Търсим…" : "Покажи статуса"}
        </button>
      </form>

      {result && (
        <section className="card space-y-3 p-5 sm:p-6" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-mono text-lg font-semibold">{result.ticketNumber}</h2>
            <span className="text-sm text-slate-500">подадено {formatDateTime(result.createdAt)}</span>
          </div>
          <p>
            Статус: <strong>{result.statusLabel}</strong>
          </p>
          {result.reply ? (
            <div className="rounded-lg bg-slate-50 p-4 text-sm whitespace-pre-wrap text-slate-700">{result.reply}</div>
          ) : (
            <p className="text-sm text-slate-500">Отговорът ще се появи тук, след като бъде изпратен.</p>
          )}
        </section>
      )}
    </div>
  );
}
