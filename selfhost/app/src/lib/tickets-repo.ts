import "server-only";
import { pool } from "./db";
import { STATUSES, TICKET_COLUMNS, type Ticket, type TicketStatus } from "./tickets";

// All queries are parameterised and run as app_user, which can only read
// tickets/orders/logs and update the four workflow columns of a ticket.

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function listTickets(limit = 500): Promise<Ticket[]> {
  const { rows } = await pool.query<Ticket>(
    `select ${TICKET_COLUMNS} from tickets order by created_at desc limit $1`,
    [limit],
  );
  return rows;
}

export async function getTicket(id: string): Promise<Ticket | null> {
  if (!UUID_RE.test(id)) return null;
  const { rows } = await pool.query<Ticket>(`select ${TICKET_COLUMNS} from tickets where id = $1`, [id]);
  return rows[0] ?? null;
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
  const { rows } = await pool.query<Ticket>(
    `update tickets set status = $2, handled_by = $3 where id = $1 returning ${TICKET_COLUMNS}`,
    [id, status, handledBy],
  );
  return rows[0] ?? null;
}

export type TrackingRow = {
  ticket_number: string;
  created_at: string;
  status: TicketStatus;
  final_reply: string | null;
  customer_email: string;
};

export async function getTicketForTracking(ticketNumber: string): Promise<TrackingRow | null> {
  const { rows } = await pool.query<TrackingRow>(
    "select ticket_number, created_at, status, final_reply, customer_email from tickets where ticket_number = $1",
    [ticketNumber],
  );
  return rows[0] ?? null;
}
