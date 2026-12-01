import { createClient } from "@/lib/supabase/server";
import { quoteStatus, rentalStatus, requestStatus } from "@/lib/labels";

const FIELD_LABELS: Record<string, string> = {
  status: "Statut",
  total_cents: "Total",
  valid_until: "Validité",
  start_date: "Début",
  end_date: "Fin",
};
const STATUS_MAPS: Record<string, Record<string, { label: string }>> = {
  quote_requests: requestStatus,
  quotes: quoteStatus,
  rentals: rentalStatus,
};

function show(table: string, field: string, value: unknown) {
  if (value === null || value === undefined) return "—";
  if (field === "status") return STATUS_MAPS[table]?.[String(value)]?.label ?? String(value);
  if (field.endsWith("_cents")) return `${(Number(value) / 100).toFixed(2).replace(".", ",")} €`;
  return String(value);
}

/** History of important changes written by the `audit_changes` trigger. */
export async function AuditTrail({ table, recordId }: { table: string; recordId: string }) {
  const db = await createClient();
  const { data } = await db
    .from("audit_log")
    .select("id, changes, created_at")
    .eq("table_name", table)
    .eq("record_id", recordId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (!data?.length) return <p className="text-muted-foreground text-sm">Aucune modification enregistrée.</p>;
  return (
    <ol className="space-y-2 text-sm">
      {data.map((entry) => (
        <li key={entry.id} className="border-brass border-l-2 pl-3">
          <p className="text-muted-foreground text-xs">{new Date(entry.created_at).toLocaleString("fr-FR")}</p>
          {Object.entries(entry.changes as Record<string, { from: unknown; to: unknown }>).map(([field, change]) => (
            <p key={field}>
              {FIELD_LABELS[field] ?? field} : {show(table, field, change.from)} → <strong className="font-medium">{show(table, field, change.to)}</strong>
            </p>
          ))}
        </li>
      ))}
    </ol>
  );
}
