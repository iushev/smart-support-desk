import { NextResponse } from "next/server";
import { ticketSchema, fieldErrors } from "@/lib/validation";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

type N8nResponse = {
  ok?: boolean;
  code?: string;
  message?: string;
  ticket_number?: string;
  urgency?: string;
};

const ERRORS: Record<string, { status: number; field?: string; message: string }> = {
  INVALID_INPUT: {
    status: 400,
    message: "Моля, попълнете всички полета с валидни данни.",
  },
  ORDER_NOT_FOUND: {
    status: 422,
    field: "orderNumber",
    message: "Не намерихме поръчка с този номер. Проверете номера в имейла за потвърждение на поръчката.",
  },
  EMAIL_MISMATCH: {
    status: 422,
    field: "email",
    message: "Имейлът не съвпада с имейла, с който е направена поръчката. Използвайте същия имейл.",
  },
};

function fail(status: number, message: string, field?: string) {
  return NextResponse.json(
    { ok: false, message, fieldErrors: field ? { [field]: message } : undefined },
    { status },
  );
}

export async function POST(request: Request) {
  if (!rateLimit(`tickets:${clientIp(request.headers)}`, 5, 60_000)) {
    return fail(429, "Твърде много опити. Моля, изчакайте минута и опитайте отново.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Невалидна заявка.");
  }

  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Моля, поправете отбелязаните полета.", fieldErrors: fieldErrors(parsed.error) },
      { status: 400 },
    );
  }

  const url = process.env.N8N_INTAKE_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_SECRET;
  const headerName = process.env.N8N_WEBHOOK_HEADER_NAME || "X-Webhook-Secret";
  if (!url || !secret) {
    console.error("n8n webhook is not configured");
    return fail(503, "Системата за запитвания временно не е достъпна. Моля, опитайте по-късно.");
  }

  const { name, email, orderNumber, message } = parsed.data;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", [headerName]: secret },
      body: JSON.stringify({ name, email, order_number: orderNumber, message }),
      signal: AbortSignal.timeout(55_000),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    console.error("n8n call failed", err);
    return fail(
      504,
      timedOut
        ? "Обработката отне твърде дълго. Ако не получите имейл до час, опитайте отново."
        : "Не успяхме да се свържем със системата за запитвания. Моля, опитайте след малко.",
    );
  }

  let data: N8nResponse = {};
  try {
    data = (await res.json()) as N8nResponse;
  } catch {
    // fall through to generic handling below
  }

  if (data.code && ERRORS[data.code]) {
    const e = ERRORS[data.code];
    return fail(e.status, e.message, e.field);
  }

  if (!res.ok || !data.ok || !data.ticket_number) {
    console.error("n8n returned an error", res.status, data);
    return fail(502, "Запитването не беше прието поради техническа грешка. Моля, опитайте отново след малко.");
  }

  return NextResponse.json({
    ok: true,
    ticketNumber: data.ticket_number,
    expectedResponse: data.urgency === "High" ? "до 4 работни часа" : "до 1 работен ден",
  });
}
