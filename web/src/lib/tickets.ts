export const STATUSES = [
  "New",
  "Auto-answered",
  "Waiting for approval",
  "Approved & sent",
  "Rejected",
  "Manual review",
  "Closed",
] as const;
export type TicketStatus = (typeof STATUSES)[number];

export const DEPARTMENTS = [
  "Technical support",
  "Returns & refunds",
  "Shipping & delivery",
  "Billing & invoices",
  "Other",
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const URGENCIES = ["High", "Medium", "Low"] as const;
export type Urgency = (typeof URGENCIES)[number];

/** Statuses that still need work from the team (used for "open" stats). */
export const OPEN_STATUSES: TicketStatus[] = ["New", "Waiting for approval", "Manual review"];

export type Ticket = {
  id: string;
  ticket_number: string;
  created_at: string;
  updated_at: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  message: string;
  language: string | null;
  department: Department | null;
  sentiment: string | null;
  sentiment_strength: number | null;
  sentiment_confidence: number | null;
  urgency: Urgency;
  ai_summary: string | null;
  ai_draft_reply: string | null;
  final_reply: string | null;
  answer_found_in_kb: boolean | null;
  refund_requested: boolean;
  refund_amount: number | null;
  injection_detected: boolean;
  rule_applied: string | null;
  status: TicketStatus;
  status_reason: string | null;
  handled_by: string | null;
};

export const STATUS_LABEL_BG: Record<TicketStatus, string> = {
  New: "Ново",
  "Auto-answered": "Автоматичен отговор",
  "Waiting for approval": "Чака одобрение",
  "Approved & sent": "Одобрено и изпратено",
  Rejected: "Отказано",
  "Manual review": "Ръчен преглед",
  Closed: "Затворено",
};

export const STATUS_STYLE: Record<TicketStatus, string> = {
  New: "bg-slate-100 text-slate-700",
  "Auto-answered": "bg-emerald-100 text-emerald-800",
  "Waiting for approval": "bg-amber-100 text-amber-800",
  "Approved & sent": "bg-sky-100 text-sky-800",
  Rejected: "bg-rose-100 text-rose-800",
  "Manual review": "bg-violet-100 text-violet-800",
  Closed: "bg-zinc-200 text-zinc-600",
};

export const URGENCY_STYLE: Record<Urgency, string> = {
  High: "bg-red-600 text-white",
  Medium: "bg-orange-100 text-orange-800",
  Low: "bg-slate-100 text-slate-600",
};

export const TICKET_COLUMNS =
  "id, ticket_number, created_at, updated_at, order_number, customer_name, customer_email, message, language, department, sentiment, sentiment_strength, sentiment_confidence, urgency, ai_summary, ai_draft_reply, final_reply, answer_found_in_kb, refund_requested, refund_amount, injection_detected, rule_applied, status, status_reason, handled_by";

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("bg-BG", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Sofia",
  });
}
