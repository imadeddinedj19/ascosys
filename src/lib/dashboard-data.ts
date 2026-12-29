import { createClient } from "./supabase/server";
import { pages, cents, summarize, type Period } from "./dashboard";

async function balance(db: Awaited<ReturnType<typeof createClient>>) {
  if (process.env.ASCO_PURCHASE_PREVIEW !== "1") {
    const { data, error } = await db
      .from("treasury_totals")
      .select("balance")
      .single();
    if (error) throw error;
    return cents(data.balance);
  }
  // Local review runs before the aggregate view is installed on Supabase.
  const [ledger, paid, deposits, salaries] = await Promise.all([
    pages((a, b) =>
      db
        .from("transactions")
        .select("direction,montant", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("payments")
        .select("montant", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("prospect_deposits")
        .select("montant", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("salary_entries")
        .select("montant", { count: "exact" })
        .neq("type", "accrual")
        .order("id")
        .range(a, b),
    ),
  ]);
  const sum = (rows: { montant: number }[]) =>
    rows.reduce((n, r) => n + cents(r.montant), 0);
  return (
    ledger.reduce(
      (n, r) => n + (r.direction === "in" ? 1 : -1) * cents(r.montant),
      0,
    ) +
    sum(paid) +
    sum(deposits) -
    sum(salaries)
  );
}
export async function dashboard(p: Period) {
  const db = await createClient();
  const [
    docs,
    pays,
    balances,
    cash,
    expenses,
    categories,
    quotes,
    orders,
    wages,
  ] = await Promise.all([
    pages((a, b) =>
      db
        .from("sales_documents")
        .select("date,client_id,total_ttc", { count: "exact" })
        .eq("type", p.source)
        .neq("statut", "brouillon")
        .gte("date", p.previous)
        .lte("date", p.to)
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("payments")
        .select("date,montant", { count: "exact" })
        .gte("date", p.previous)
        .lte("date", p.to)
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("client_balance")
        .select("client_id,company_name,solde", { count: "exact" })
        .order("client_id")
        .range(a, b),
    ),
    balance(db),
    pages((a, b) =>
      db
        .from("transactions")
        .select("category_id,montant", { count: "exact" })
        .eq("direction", "out")
        .gte("date", p.from)
        .lte("date", p.to)
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("transaction_categories")
        .select("id,name", { count: "exact" })
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      db
        .from("proformas")
        .select("statut", { count: "exact" })
        .gte("date", p.from)
        .lte("date", p.to)
        .neq("statut", "brouillon")
        .order("id")
        .range(a, b),
    ),
    db
      .from("order_queue")
      .select("id", { count: "exact", head: true })
      .in("statut", ["en_attente", "en_cours"]),
    pages((a, b) =>
      db
        .from("salary_entries")
        .select("montant", { count: "exact" })
        .neq("type", "accrual")
        .gte("date", p.from)
        .lte("date", p.to)
        .order("id")
        .range(a, b),
    ),
  ]);
  if (orders.error || orders.count === null)
    throw Error("Soldes ou commandes indisponibles");
  const stats = summarize(p, docs, pays);
  const names = new Map(balances.map((b) => [b.client_id, b.company_name]));
  const labels = new Map(categories.map((c) => [c.id, c.name]));
  const costs = new Map<string, number>();
  for (const e of expenses) {
    const name = labels.get(e.category_id ?? "") ?? "Sans catégorie";
    costs.set(name, (costs.get(name) ?? 0) + cents(e.montant));
  }
  if (wages.length)
    costs.set(
      "Salaire",
      (costs.get("Salaire") ?? 0) +
        wages.reduce((n, r) => n + cents(r.montant), 0),
    );
  const debt = balances
    .filter((b) => Number(b.solde) > 0)
    .sort((a, b) => b.solde - a.solde);
  return {
    ...stats,
    names,
    costs,
    debt,
    credits: balances.reduce((sum, b) => sum + Math.max(0, -cents(b.solde)), 0),
    totalDebt: debt.reduce((sum, b) => sum + cents(b.solde), 0),
    cash,
    quotes: quotes.length,
    accepted: quotes.filter((q) => q.statut === "valide").length,
    orders: orders.count,
  };
}

export async function products(p: Period) {
  const db = await createClient();
  const lines = await pages((a, b) =>
    db
      .from("sales_document_lines")
      .select(
        "product_id,designation,quantite,total_ht,sales_documents!inner(date)",
        { count: "exact" },
      )
      .eq("sales_documents.type", p.source)
      .neq("sales_documents.statut", "brouillon")
      .gte("sales_documents.date", p.from)
      .lte("sales_documents.date", p.to)
      .order("id")
      .range(a, b),
  );
  const totals = new Map<
    string,
    { name: string; qty: number; value: number }
  >();
  for (const line of lines) {
    const key = line.product_id ?? line.designation;
    const row = totals.get(key) ?? { name: line.designation, qty: 0, value: 0 };
    row.qty += Number(line.quantite);
    row.value += cents(line.total_ht);
    totals.set(key, row);
  }
  const items = [...totals.values()];
  return {
    value: items.sort((a, b) => b.value - a.value).slice(0, 10),
    qty: items.sort((a, b) => b.qty - a.qty).slice(0, 10),
  };
}
