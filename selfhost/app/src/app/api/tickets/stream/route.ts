import { getStaff } from "@/lib/staff";
import { getTicket } from "@/lib/tickets-repo";
import { ensureTicketListener, onTicketChanged } from "@/lib/ticket-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Live dashboard updates (replaces Supabase Realtime): Postgres trigger -> pg_notify('tickets_changed', id)
// -> one shared LISTEN connection (lib/ticket-events.ts) -> Server-Sent Events to signed-in staff.
// A stream holds no database connection; each event runs one short query for the changed row.
export async function GET(request: Request) {
  if (!(await getStaff())) return new Response("Unauthorized", { status: 401 });

  try {
    await ensureTicketListener();
  } catch (err) {
    console.error("cannot start tickets_changed listener", err);
    return new Response("Live updates unavailable", { status: 503 });
  }

  const encoder = new TextEncoder();
  let closed = false;
  let unsubscribe: (() => void) | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    if (closed) return;
    closed = true;
    unsubscribe?.();
    if (heartbeat) clearInterval(heartbeat);
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          stop();
        }
      };

      unsubscribe = onTicketChanged(async (id) => {
        try {
          const ticket = await getTicket(id);
          if (ticket) send(`event: ticket\ndata: ${JSON.stringify(ticket)}\n\n`);
        } catch (err) {
          console.error("SSE ticket lookup failed", err);
        }
      });
      send(": connected\n\n");
      heartbeat = setInterval(() => send(": ping\n\n"), 25_000);

      const onAbort = () => {
        stop();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      if (request.signal.aborted) onAbort();
      else request.signal.addEventListener("abort", onAbort, { once: true });
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
