"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Field } from "@/components/Field";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await authClient.signIn.email({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      setError(
        error.status === 401 || error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Грешен имейл или парола."
          : error.status === 429
            ? "Твърде много опити. Изчакайте минута."
            : "Входът не успя. Опитайте отново.",
      );
      return;
    }
    // Full page load instead of router.replace + router.refresh: the client router may still hold
    // a prefetched "/dashboard -> /login" redirect from before sign-in, and refresh() can re-render
    // /login after the replace. A hard navigation sends the new session cookies and drops that cache.
    window.location.replace(next);
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5">
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}
      <Field id="email" label="Имейл">
        {(a) => (
          <input
            {...a}
            className="field"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <Field id="password" label="Парола">
        {(a) => (
          <input
            {...a}
            className="field"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <button className="btn w-full" disabled={loading}>
        {loading ? "Влизане…" : "Вход"}
      </button>
    </form>
  );
}
