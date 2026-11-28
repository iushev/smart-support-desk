import Link from "next/link";
import { notFound } from "next/navigation";
import { getStaffContext } from "@/lib/supabase/server";
import { TICKET_COLUMNS, formatDateTime, type Ticket } from "@/lib/tickets";
import { SentimentText, StatusBadge, UrgencyBadge } from "@/components/Badges";
import { StatusChanger } from "./StatusChanger";

const UUID_RE = /^[0-9a-f-]{36}$/i;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="mb-2 text-sm font-semibold text-slate-500">{title}</h2>
      {children}
    </section>
  );
}

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase, staff } = await getStaffContext();
  if (!staff) return null;

  const { data } = await supabase.from("tickets").select(TICKET_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const t = data as Ticket;

  const { data: order } = await supabase
    .from("orders")
    .select("product, purchase_date, amount_eur, delivery_status")
    .eq("order_number", t.order_number)
    .maybeSingle();

  return (
    <div className="space-y-4">
      <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-900">
        ← Всички запитвания
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{t.ticket_number}</h1>
        <StatusBadge status={t.status} />
        <UrgencyBadge urgency={t.urgency} />
        {t.injection_detected && (
          <span className="rounded bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">Открит опит за injection</span>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Section title="Съобщение на клиента">
            <p className="whitespace-pre-wrap">{t.message}</p>
          </Section>
          <Section title="AI резюме">
            <p>{t.ai_summary ?? <span className="text-slate-400">—</span>}</p>
          </Section>
          <Section title="Решение по политиката">
            <p className="font-medium">{t.rule_applied ?? "—"}</p>
            <p className="text-sm text-slate-600">{t.status_reason ?? "—"}</p>
          </Section>
          <Section title="AI чернова на отговор">
            <p className="whitespace-pre-wrap text-sm">{t.ai_draft_reply ?? <span className="text-slate-400">Няма чернова.</span>}</p>
          </Section>
          <Section title="Финален отговор (изпратен на клиента)">
            <p className="whitespace-pre-wrap text-sm">{t.final_reply ?? <span className="text-slate-400">Още не е изпратен.</span>}</p>
          </Section>
        </div>

        <aside className="space-y-4">
          <Section title="Смяна на статус">
            <StatusChanger id={t.id} current={t.status} staffEmail={staff.email} />
          </Section>
          <Section title="Клиент и поръчка">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-slate-500">Клиент</dt>
              <dd>{t.customer_name}</dd>
              <dt className="text-slate-500">Имейл</dt>
              <dd className="break-all">{t.customer_email}</dd>
              <dt className="text-slate-500">Поръчка</dt>
              <dd className="font-mono">{t.order_number}</dd>
              {order && (
                <>
                  <dt className="text-slate-500">Продукт</dt>
                  <dd>{order.product}</dd>
                  <dt className="text-slate-500">Покупка</dt>
                  <dd>{new Date(order.purchase_date).toLocaleDateString("bg-BG")}</dd>
                  <dt className="text-slate-500">Сума</dt>
                  <dd>€{Number(order.amount_eur).toFixed(2)}</dd>
                  <dt className="text-slate-500">Доставка</dt>
                  <dd>{order.delivery_status}</dd>
                </>
              )}
            </dl>
          </Section>
          <Section title="AI триаж">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-slate-500">Отдел</dt>
              <dd>{t.department ?? "—"}</dd>
              <dt className="text-slate-500">Настроение</dt>
              <dd>
                <SentimentText sentiment={t.sentiment} strength={t.sentiment_strength} />
                {t.sentiment_confidence != null && (
                  <span className="text-slate-400"> (увереност {Number(t.sentiment_confidence).toFixed(2)})</span>
                )}
              </dd>
              <dt className="text-slate-500">Език</dt>
              <dd>{t.language ?? "—"}</dd>
              <dt className="text-slate-500">Отговор в наръчника</dt>
              <dd>{t.answer_found_in_kb == null ? "—" : t.answer_found_in_kb ? "Да" : "Не"}</dd>
              <dt className="text-slate-500">Връщане на пари</dt>
              <dd>
                {t.refund_requested ? `Да${t.refund_amount != null ? ` (€${Number(t.refund_amount).toFixed(2)})` : ""}` : "Не"}
              </dd>
              <dt className="text-slate-500">Обработено от</dt>
              <dd>{t.handled_by ?? "—"}</dd>
              <dt className="text-slate-500">Създадено</dt>
              <dd>{formatDateTime(t.created_at)}</dd>
              <dt className="text-slate-500">Обновено</dt>
              <dd>{formatDateTime(t.updated_at)}</dd>
            </dl>
          </Section>
        </aside>
      </div>
    </div>
  );
}
