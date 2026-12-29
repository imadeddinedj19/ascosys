import { SupabaseNotice } from "@/components/layout/supabase-notice";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { pages } from "@/lib/dashboard";
import { activity, purchaseInfo } from "@/lib/ledger";
import { TresorerieView } from "./tresorerie-view";

export const metadata = { title: "Trésorerie · AscoSys" };
const preview = process.env.ASCO_PURCHASE_PREVIEW === "1";
async function getData() {
  const db = await createClient();
  const [
    manual,
    categories,
    payments,
    deposits,
    salaries,
    clients,
    prospects,
    employees,
    purchases,
  ] = await Promise.all([
    pages((a, b) =>
      db
        .from("transactions")
        .select("*", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("transaction_categories")
        .select("*", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("payments")
        .select("*", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("prospect_deposits")
        .select("*", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("salary_entries")
        .select("*", { count: "exact" })
        .neq("type", "accrual")
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("clients")
        .select("id,company_name", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("prospects")
        .select("id,name", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("employees")
        .select("id,name", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    preview
      ? []
      : pages((a, b) =>
          db
            .from("material_purchases")
            .select("transaction_id,lines", { count: "exact" })
            .not("transaction_id", "is", null)
            .order("id")
            .range(a, b),
        ),
  ]);
  const linked = new Map(purchases.map((p) => [p.transaction_id, p]));
  const transactions = manual.map((t) => {
    const p = linked.get(t.id);
    return p ? { ...t, ...purchaseInfo(p) } : t;
  });
  return {
    categories: categories.sort((a, b) => a.sort_order - b.sort_order),
    transactions: [
      ...transactions,
      ...activity(
        payments,
        deposits,
        salaries,
        new Map(clients.map((c) => [c.id, c.company_name])),
        new Map(prospects.map((c) => [c.id, c.name])),
        new Map(employees.map((c) => [c.id, c.name])),
      ),
    ],
  };
}
export default async function Page() {
  if (!isSupabaseConfigured()) return <SupabaseNotice />;
  const data = await getData().catch(() => null);
  if (!data)
    return (
      <p role="alert">Registre incomplet. Actualisez la page pour réessayer.</p>
    );
  return <TresorerieView {...data} preview={preview} />;
}
