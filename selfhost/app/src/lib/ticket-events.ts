import "server-only";
import { EventEmitter } from "node:events";
import { Client } from "pg";

// One dedicated LISTEN connection per server process (outside the query pool), fanned out
// to every open dashboard stream. Open dashboards therefore never hold pool connections.
type State = { emitter: EventEmitter; client?: Client; starting?: Promise<void> };
const g = globalThis as unknown as { __hometechTicketEvents?: State };
const state: State = (g.__hometechTicketEvents ??= { emitter: new EventEmitter().setMaxListeners(0) });

export const TICKET_CHANGED = "changed";

async function start(): Promise<void> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  client.on("notification", (msg) => {
    if (msg.channel === "tickets_changed" && msg.payload) state.emitter.emit(TICKET_CHANGED, msg.payload);
  });
  client.on("error", (err) => {
    console.error("tickets_changed listener lost", err.message);
    if (state.client === client) state.client = undefined;
    client.end().catch(() => {});
  });
  try {
    await client.connect();
    await client.query("LISTEN tickets_changed");
  } catch (err) {
    await client.end().catch(() => {});
    throw err;
  }
  state.client = client;
}

/** Ensures the shared LISTEN connection is up; reconnects lazily after an error. */
export async function ensureTicketListener(): Promise<void> {
  if (state.client) return;
  state.starting ??= start().finally(() => {
    state.starting = undefined;
  });
  await state.starting;
}

export function onTicketChanged(handler: (id: string) => void): () => void {
  state.emitter.on(TICKET_CHANGED, handler);
  return () => state.emitter.off(TICKET_CHANGED, handler);
}
