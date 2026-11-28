"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  DEPARTMENTS,
  OPEN_STATUSES,
  STATUSES,
  STATUS_LABEL_BG,
  URGENCIES,
  formatDateTime,
  type Ticket,
} from "@/lib/tickets";
import { SentimentText, StatusBadge, UrgencyBadge } from "@/components/Badges";

type LiveState = "connecting" | "live" | "offline";

export function TicketBoard({ initialTickets }: { initialTickets: Ticket[] }) {
  const [tickets, setTickets] = useState<Ticket[]>(initialTickets);
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [urgency, setUrgency] = useState("");
  const [live, setLive] = useState<LiveState>("connecting");
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      // The component may have unmounted while getSession was pending (Strict Mode, fast navigation).
      if (cancelled) return;
      if (data.session) supabase.realtime.setAuth(data.session.access_token);

      channel = supabase
        .channel("tickets-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, (payload) => {
          if (payload.eventType === "DELETE") {
            const oldId = (payload.old as Partial<Ticket>).id;
            setTickets((list) => list.filter((t) => t.id !== oldId));
            return;
          }
          const row = payload.new as Ticket;
          setTickets((list) => {
            const rest = list.filter((t) => t.id !== row.id);
            return [row, ...rest].sort((a, b) => b.created_at.localeCompare(a.created_at));
          });
          setFlash(row.id);
          setTimeout(() => setFlash((f) => (f === row.id ? null : f)), 2500);
        })
        .subscribe((s) => setLive(s === "SUBSCRIBED" ? "live" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" ? "offline" : "connecting"));
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const open = useMemo(() => tickets.filter((t) => OPEN_STATUSES.includes(t.status)), [tickets]);

  const byDepartment = useMemo(
    () =>
      [...DEPARTMENTS, null].map((d) => ({
        label: d ?? "Без отдел",
        count: open.filter((t) => t.department === d).length,
      })).filter((x) => x.label !== "Без отдел" || x.count > 0),
    [open],
  );
  const byUrgency = useMemo(
    () => URGENCIES.map((u) => ({ label: u, count: open.filter((t) => t.urgency === u).length })),
    [open],
  );

  const filtered = tickets.filter(
    (t) =>
      (!status || t.status === status) &&
      (!department || t.department === department) &&
      (!urgency || t.urgency === urgency),
  );

  return (
    <div className="space-y-6">
      {/* Stats */}
      <section className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-500">Отворени по спешност</h2>
            <span className="text-2xl font-bold">{open.length}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {byUrgency.map((u) => (
              <button
                key={u.label}
                onClick={() => setUrgency(urgency === u.label ? "" : u.label)}
                className={`rounded-lg border p-2 text-center transition ${
                  u.label === "High" && u.count > 0 ? "border-red-300 bg-red-50" : "border-slate-200"
                } ${urgency === u.label ? "ring-2 ring-slate-900" : ""}`}
              >
                <div className={`text-xl font-bold ${u.label === "High" && u.count > 0 ? "text-red-700" : ""}`}>{u.count}</div>
                <div className="text-xs text-slate-500">{u.label}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-sm font-semibold text-slate-500">Отворени по отдел</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {byDepartment.map((d) => (
              <button
                key={d.label}
                onClick={() => DEPARTMENTS.includes(d.label as never) && setDepartment(department === d.label ? "" : d.label)}
                className={`rounded-lg border border-slate-200 p-2 text-left transition ${department === d.label ? "ring-2 ring-slate-900" : ""}`}
              >
                <div className="text-xl font-bold">{d.count}</div>
                <div className="text-xs leading-tight text-slate-500">{d.label}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="flex flex-wrap items-center gap-2">
        <select className="field w-auto py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус">
          <option value="">Всички статуси</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL_BG[s]}
            </option>
          ))}
        </select>
        <select className="field w-auto py-2 text-sm" value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Отдел">
          <option value="">Всички отдели</option>
          {DEPARTMENTS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select className="field w-auto py-2 text-sm" value={urgency} onChange={(e) => setUrgency(e.target.value)} aria-label="Спешност">
          <option value="">Всяка спешност</option>
          {URGENCIES.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        {(status || department || urgency) && (
          <button className="text-sm text-slate-500 underline" onClick={() => { setStatus(""); setDepartment(""); setUrgency(""); }}>
            Изчисти
          </button>
        )}
        <span className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
          <span
            className={`h-2 w-2 rounded-full ${live === "live" ? "bg-emerald-500" : live === "offline" ? "bg-rose-500" : "bg-amber-400"}`}
          />
          {live === "live" ? "На живо" : live === "offline" ? "Няма връзка" : "Свързване…"}
        </span>
      </section>

      {/* List */}
      <section className="card overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-slate-500">Няма запитвания по тези критерии.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/dashboard/${t.id}`}
                  prefetch={false}
                  className={`grid gap-1 px-4 py-3 transition hover:bg-slate-50 md:grid-cols-[7rem_1fr_11rem_9rem_10rem] md:items-center md:gap-4 ${
                    t.urgency === "High" && OPEN_STATUSES.includes(t.status) ? "border-l-4 border-red-600 bg-red-50/60" : "border-l-4 border-transparent"
                  } ${flash === t.id ? "bg-amber-50" : ""}`}
                >
                  <div className="flex items-center gap-2 md:block">
                    <div className="font-mono text-sm font-semibold">{t.ticket_number}</div>
                    <div className="text-xs text-slate-400">{formatDateTime(t.created_at)}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">
                      {t.customer_name} <span className="font-normal text-slate-400">· {t.order_number}</span>
                      {t.injection_detected && <span className="ml-2 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">INJECTION</span>}
                    </div>
                    <div className="truncate text-sm text-slate-500">{t.ai_summary ?? t.message}</div>
                  </div>
                  <div className="text-xs text-slate-600">{t.department ?? "—"}</div>
                  <div className="flex items-center gap-2 text-xs">
                    <UrgencyBadge urgency={t.urgency} />
                    <SentimentText sentiment={t.sentiment} strength={t.sentiment_strength} />
                  </div>
                  <div>
                    <StatusBadge status={t.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
