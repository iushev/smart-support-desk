"use client";

import { useState } from "react";
import Link from "next/link";
import { ticketSchema, fieldErrors, type FieldErrors } from "@/lib/validation";
import { Field } from "./Field";

type Success = { ticketNumber: string; expectedResponse: string };

export function SupportForm() {
  const [values, setValues] = useState({ name: "", email: "", orderNumber: "", message: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<Success | null>(null);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = ticketSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/tickets", {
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
      setSuccess({ ticketNumber: data.ticketNumber, expectedResponse: data.expectedResponse });
    } catch {
      setFormError("Няма връзка със сървъра. Проверете интернет връзката си и опитайте отново.");
    } finally {
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="card space-y-4 p-6 text-center" role="status">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
        <h2 className="text-xl font-semibold">Запитването е прието</h2>
        <p className="text-slate-600">
          Номер на запитването: <span className="font-mono text-lg font-semibold text-slate-900">{success.ticketNumber}</span>
        </p>
        <p className="text-slate-600">
          Очаквано време за отговор: <strong>{success.expectedResponse}</strong>. Отговорът ще пристигне на{" "}
          <strong>{values.email}</strong>.
        </p>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <Link href={`/track?t=${encodeURIComponent(success.ticketNumber)}`} className="btn-ghost">
            Проследи запитването
          </Link>
          <button
            className="btn"
            onClick={() => {
              setSuccess(null);
              setValues({ name: "", email: "", orderNumber: "", message: "" });
            }}
          >
            Ново запитване
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card space-y-5 p-5 sm:p-6">
      {formError && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {formError}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Име и фамилия" error={errors.name}>
          {(a) => <input {...a} className="field" autoComplete="name" value={values.name} onChange={set("name")} />}
        </Field>
        <Field id="email" label="Имейл" error={errors.email} hint="Имейлът, с който сте поръчали.">
          {(a) => (
            <input
              {...a}
              className="field"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={values.email}
              onChange={set("email")}
            />
          )}
        </Field>
      </div>

      <Field id="orderNumber" label="Номер на поръчка" error={errors.orderNumber} hint="Например HT-10421">
        {(a) => (
          <input
            {...a}
            className="field font-mono uppercase"
            autoCapitalize="characters"
            placeholder="HT-"
            value={values.orderNumber}
            onChange={set("orderNumber")}
          />
        )}
      </Field>

      <Field id="message" label="Съобщение" error={errors.message}>
        {(a) => (
          <textarea
            {...a}
            className="field min-h-36 resize-y"
            placeholder="Опишете проблема или въпроса си…"
            value={values.message}
            onChange={set("message")}
          />
        )}
      </Field>

      <button type="submit" className="btn w-full py-3 text-base" disabled={submitting}>
        {submitting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {submitting ? "Изпращаме и анализираме…" : "Изпрати запитване"}
      </button>
      <p className="text-center text-xs text-slate-500">
        Работно време: понеделник–петък, 09:00–18:00.
      </p>
    </form>
  );
}
