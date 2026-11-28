import { redirect } from "next/navigation";
import { getStaff } from "@/lib/staff";
import { listTickets } from "@/lib/tickets-repo";
import type { Ticket } from "@/lib/tickets";
import { TicketBoard } from "./TicketBoard";

export default async function DashboardPage() {
  if (!(await getStaff())) redirect("/login?next=/dashboard");

  let tickets: Ticket[] | null = null;
  try {
    tickets = await listTickets();
  } catch (err) {
    console.error("listTickets failed", err);
  }

  if (!tickets) {
    return (
      <div role="alert" className="card border-rose-200 bg-rose-50 p-4 text-rose-700">
        Неуспешно зареждане на запитванията. Опитайте отново след малко.
      </div>
    );
  }
  return <TicketBoard initialTickets={tickets} />;
}
