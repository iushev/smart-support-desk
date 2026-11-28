"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { STATUSES, STATUS_LABEL_BG, type TicketStatus } from "@/lib/tickets";

export function StatusChanger({ id, current, staffEmail }: { id: string; current: TicketStatus; staffEmail: string }) {
  const router = useRouter();
  const [value, setValue] = useState<TicketStatus>(current);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setSaving(true);
    setMsg(null);
    const supabase = createClient();
    const { error, count } = await supabase
      .from("tickets")
      .update({ status: value, handled_by: staffEmail }, { count: "exact" })
      .eq("id", id);
    setSaving(false);
    if (error || count === 0) {
      setMsg({ ok: false, text: error ? `Грешка: ${error.message}` : "Нямате права да променяте това запитване." });
      return;
    }
    setMsg({ ok: true, text: "Статусът е обновен." });
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <select className="field py-2 text-sm" value={value} onChange={(e) => setValue(e.target.value as TicketStatus)}>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL_BG[s]}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <button className="btn flex-1" onClick={save} disabled={saving || value === current}>
          {saving ? "Запазване…" : "Запази"}
        </button>
        {current !== "Closed" && (
          <button className="btn-ghost" onClick={() => setValue("Closed")} disabled={saving}>
            Затвори
          </button>
        )}
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-600"}`}>{msg.text}</p>}
    </div>
  );
}
