import { getStaff } from "@/lib/staff";
import { pool } from "@/lib/db";
import { TICKET_COLUMNS } from "@/lib/tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Live dashboard updates (replaces Supabase Realtime): Postgres trigger -> pg_notify('tickets_changed', id)
// -> LISTEN here -> Server-Sent Events to signed-in staff. Each event carries the full ticket row.
export async function GET(request: Request) {
  if (!(await getStaff())) return new Response("Unauthorized", { status: 401 });

  const client = await pool.connect();
  const encoder = new TextEncoder();
  let closed = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    client.removeAllListeners("notification");
    try {
      await client.query("UNLISTEN tickets_changed");
    } catch {
      /* connection already gone */
    }
    client.release();
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: string) => {
        if (!closed) controller.enqueue(encoder.encode(chunk));
      };

      client.on("notification", async (msg) => {
        if (msg.channel !== "tickets_changed" || !msg.payload) return;
        try {
          const { rows } = await pool.query(`select ${TICKET_COLUMNS} from tickets where id = $1`, [msg.payload]);
          if (rows[0]) send(`event: ticket\ndata: ${JSON.stringify(rows[0])}\n\n`);
        } catch (err) {
          console.error("SSE ticket lookup failed", err);
        }
      });

      await client.query("LISTEN tickets_changed");
      send(": connected\n\n");
      heartbeat = setInterval(() => send(": ping\n\n"), 25_000);

      request.signal.addEventListener("abort", () => {
        void cleanup();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      void cleanup();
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
