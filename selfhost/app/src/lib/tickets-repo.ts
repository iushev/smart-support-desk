import "server-only";
import { pool } from "./db";
import { STATUSES, TICKET_COLUMNS, type Ticket, type TicketStatus } from "./tickets";

// All queries are parameterised and run as app_user, which can only read
// tickets/orders/logs and update the four workflow columns of a ticket.

const UUID_RE = /^[0-9a-f-]{36}$/i;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : (v as string));

/** The UI expects ISO strings for timestamps (as it did with Supabase/PostgREST). */
function toTicket(row: Record<string, unknown>): Ticket {
  return { ...row, created_at: iso(row.created_at), updated_at: iso(row.updated_at) } as Ticket;
}

export async function listTickets(limit = 500): Promise<Ticket[]> {
  const { rows } = await pool.query(`select ${TICKET_COLUMNS} from tickets order by created_at desc limit $1`, [limit]);
  return rows.map(toTicket);
}

export async function getTicket(id: string): Promise<Ticket | null> {
  if (!UUID_RE.test(id)) return null;
  const { rows } = await pool.query(`select ${TICKET_COLUMNS} from tickets where id = $1`, [id]);
  return rows[0] ? toTicket(rows[0]) : null;
}

export type OrderSummary = {
  product: string;
  purchase_date: string;
  amount_eur: number;
  delivery_status: string;
};

export async function getOrderSummary(orderNumber: string): Promise<OrderSummary | null> {
  const { rows } = await pool.query<OrderSummary>(
    "select product, purchase_date, amount_eur, delivery_status from orders where order_number = $1",
    [orderNumber],
  );
  return rows[0] ?? null;
}

export async function updateTicketStatus(id: string, status: TicketStatus, handledBy: string): Promise<Ticket | null> {
  if (!UUID_RE.test(id) || !STATUSES.includes(status)) return null;
  const { rows } = await pool.query(
    `update tickets set status = $2, handled_by = $3 where id = $1 returning ${TICKET_COLUMNS}`,
    [id, status, handledBy],
  );
  return rows[0] ? toTicket(rows[0]) : null;
}

export type TrackingRow = {
  ticket_number: string;
  created_at: string;
  status: TicketStatus;
  final_reply: string | null;
  customer_email: string;
};

export async function getTicketForTracking(ticketNumber: string): Promise<TrackingRow | null> {
  const { rows } = await pool.query(
    "select ticket_number, created_at, status, final_reply, customer_email from tickets where ticket_number = $1",
    [ticketNumber],
  );
  return rows[0] ? ({ ...rows[0], created_at: iso(rows[0].created_at) } as TrackingRow) : null;
}
