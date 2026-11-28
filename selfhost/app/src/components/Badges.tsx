import { STATUS_LABEL_BG, STATUS_STYLE, URGENCY_STYLE, type TicketStatus, type Urgency } from "@/lib/tickets";

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL_BG[status]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${URGENCY_STYLE[urgency]}`}>
      {urgency}
    </span>
  );
}

export function SentimentText({ sentiment, strength }: { sentiment: string | null; strength: number | null }) {
  if (!sentiment) return <span className="text-slate-400">—</span>;
  const color =
    sentiment === "Negative" ? "text-rose-700" : sentiment === "Positive" ? "text-emerald-700" : "text-slate-600";
  return (
    <span className={color}>
      {sentiment}
      {strength != null && <span className="text-slate-400"> · {Number(strength).toFixed(2)}</span>}
    </span>
  );
}
