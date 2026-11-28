import { NextResponse } from "next/server";
import { z } from "zod";
import { getStaff } from "@/lib/staff";
import { updateTicketStatus } from "@/lib/tickets-repo";
import { STATUSES } from "@/lib/tickets";

export const runtime = "nodejs";

const bodySchema = z.object({ status: z.enum(STATUSES) });

// Staff-only: change a ticket's status. Only `status` and `handled_by` are written.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaff();
  if (!staff) return NextResponse.json({ ok: false, message: "Нужен е вход." }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, message: "Невалиден статус." }, { status: 400 });

  const { id } = await params;
  try {
    const ticket = await updateTicketStatus(id, parsed.data.status, staff.email);
    if (!ticket) return NextResponse.json({ ok: false, message: "Запитването не е намерено." }, { status: 404 });
    return NextResponse.json({ ok: true, status: ticket.status });
  } catch (err) {
    console.error("updateTicketStatus failed", err);
    return NextResponse.json({ ok: false, message: "Грешка при запис." }, { status: 500 });
  }
}
