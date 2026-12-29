import type {
  Transaction,
  Payment,
  SalaryEntry,
  ProspectDeposit,
} from "./supabase/types";
import { description, unit, type Purchase } from "./purchases";
export type Movement = Transaction & {
  origin?: string;
  href?: string;
  simulation?: boolean;
};
export const currency = (n: number) => Math.round(Number(n) * 100);
export function totals(rows: Pick<Transaction, "direction" | "montant">[]) {
  let inn = 0,
    out = 0;
  for (const t of rows)
    if (t.direction === "in") inn += currency(t.montant);
    else out += currency(t.montant);
  return { inn: inn / 100, out: out / 100, net: (inn - out) / 100 };
}
export function activity(
  payments: Payment[],
  deposits: ProspectDeposit[],
  salaries: SalaryEntry[],
  clients: Map<string, string>,
  prospects: Map<string, string>,
  employees: Map<string, string>,
) {
  const result: Movement[] = [];
  function add(
    r: Payment | ProspectDeposit | SalaryEntry,
    origin: string,
    href: string,
    tiers?: string,
  ) {
    result.push({
      id: origin + ":" + r.id,
      date: r.date,
      created_at: r.created_at,
      montant: r.montant,
      origin,
      href,
      tiers: tiers ?? null,
      category_id: null,
      direction: "employee_id" in r ? "out" : "in",
      reference: "reference" in r ? r.reference : null,
      description: ["mode" in r ? r.mode : null, r.note]
        .filter(Boolean)
        .join(" · "),
    });
  }
  for (const r of payments)
    add(r, "Paiement client", "/paiements", clients.get(r.client_id));
  for (const r of deposits)
    add(r, "Acompte devis", "/devis", prospects.get(r.prospect_id));
  for (const r of salaries)
    if (r.type !== "accrual")
      add(
        r,
        r.type === "avance" ? "Avance salaire" : "Salaire",
        "/salaires",
        employees.get(r.employee_id),
      );
  return result;
}
export function purchaseInfo(p: Pick<Purchase, "lines">) {
  return {
    origin: "Achat fournisseur",
    href: "/achats",
    description: p.lines
      .map((l) => description(l) + " · " + l.received + " " + unit(l))
      .join(" / "),
  };
}
export function simulated(purchases: Purchase[]): Movement[] {
  return purchases
    .filter((p) => p.paid_on)
    .map((p) => ({
      ...purchaseInfo(p),
      simulation: true,
      id: "test:" + p.id,
      date: p.paid_on!,
      created_at: p.paid_on!,
      direction: "out",
      montant: p.amount,
      category_id: null,
      tiers: p.supplier,
      reference: [p.invoice, p.delivery].filter(Boolean).join(" · "),
    }));
}
