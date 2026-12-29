import { createClient } from "@/lib/supabase/server";
import { pages } from "@/lib/dashboard";
import { Purchases } from "./purchases";
export async function PurchasePage({ plastic }: { plastic: boolean }) {
  if (process.env.ASCO_PURCHASE_PREVIEW === "1")
    return <Purchases plastic={plastic} initial={[]} preview />;
  const db = await createClient();
  const rows = await pages((a, b) =>
    db
      .from("material_purchases")
      .select("*", { count: "exact" })
      .order("ordered_on", { ascending: false })
      .order("id")
      .range(a, b),
  ).catch(() => null);
  if (!rows)
    return (
      <p role="alert">
        Achats indisponibles. Vérifiez la connexion et la migration 0008.
      </p>
    );
  return <Purchases plastic={plastic} initial={rows} preview={false} />;
}
