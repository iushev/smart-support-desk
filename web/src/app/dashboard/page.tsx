import { getStaffContext } from "@/lib/supabase/server";
import { TICKET_COLUMNS, type Ticket } from "@/lib/tickets";
import { TicketBoard } from "./TicketBoard";

export default async function DashboardPage() {
  const { supabase, staff } = await getStaffContext();
  if (!staff) return null; // layout shows the "no access" message

  const { data, error } = await supabase
    .from("tickets")
    .select(TICKET_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return (
      <div role="alert" className="card border-rose-200 bg-rose-50 p-4 text-rose-700">
        Неуспешно зареждане на запитванията: {error.message}
      </div>
    );
  }

  return <TicketBoard initialTickets={(data ?? []) as Ticket[]} />;
}
