import { NextResponse } from "next/server";
import { trackSchema, fieldErrors } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { getTicketForTracking } from "@/lib/tickets-repo";
import { STATUS_LABEL_BG, type TicketStatus } from "@/lib/tickets";

export const runtime = "nodejs";

// Statuses where the customer has actually been sent a reply.
const REPLY_VISIBLE: TicketStatus[] = ["Auto-answered", "Approved & sent", "Rejected", "Closed"];

export async function POST(request: Request) {
  if (!rateLimit(`track:${clientIp(request.headers)}`, 10, 60_000)) {
    return NextResponse.json(
      { ok: false, message: "Твърде много опити. Моля, изчакайте минута." },
      { status: 429 },
    );
  }

  const parsed = trackSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Моля, поправете отбелязаните полета.", fieldErrors: fieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  const { ticketNumber, email } = parsed.data;
  let data;
  try {
    data = await getTicketForTracking(ticketNumber);
  } catch (error) {
    console.error("track lookup failed", error);
    return NextResponse.json({ ok: false, message: "Услугата временно не е достъпна." }, { status: 503 });
  }

  // Same answer for "not found" and "wrong email" so ticket numbers can't be probed.
  if (!data || data.customer_email.toLowerCase() !== email) {
    return NextResponse.json(
      { ok: false, message: "Не намерихме запитване с този номер и имейл." },
      { status: 404 },
    );
  }

  const status = data.status as TicketStatus;
  return NextResponse.json({
    ok: true,
    ticketNumber: data.ticket_number,
    createdAt: data.created_at,
    statusLabel: STATUS_LABEL_BG[status],
    reply: REPLY_VISIBLE.includes(status) ? data.final_reply : null,
  });
}
