export type Line = {
  kind: "plastic" | "carton" | "other";
  name: string;
  width: string;
  microns: string;
  ordered: string;
  received: string;
  price: string;
};
export type Purchase = {
  id: string;
  supplier: string;
  ordered_on: string;
  received_on: string | null;
  paid_on: string | null;
  invoice: string;
  delivery: string;
  vat: string;
  lines: Line[];
  revision: number;
  amount: number;
  transaction_id: string | null;
};
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Algiers" }).format(
    new Date(),
  );
export const blank = (): Line => ({
  kind: "plastic",
  name: "",
  width: "",
  microns: "",
  ordered: "",
  received: "",
  price: "",
});
export const newPurchase = (): Purchase => ({
  id: crypto.randomUUID(),
  supplier: "",
  ordered_on: today(),
  received_on: null,
  paid_on: null,
  invoice: "",
  delivery: "",
  vat: "0",
  lines: [blank()],
  revision: 0,
  amount: 0,
  transaction_id: null,
});
export const description = (l: Line) =>
  l.kind === "plastic"
    ? "Bobine · " + l.width + " mm × " + l.microns + " µm"
    : l.kind === "carton"
      ? "Carton " + l.name
      : l.name;
export const unit = (l: Line) => (l.kind === "plastic" ? "kg" : "u");
export function total(p: Purchase) {
  const base = p.lines.reduce(
    (sum, l) =>
      sum +
      Math.round(
        (Math.round(Number(p.received_on ? l.received : l.ordered) * 1000) *
          Math.round(Number(l.price) * 100)) /
          1000,
      ),
    0,
  );
  return (
    (base + Math.round((base * Math.round(Number(p.vat) * 100)) / 10000)) / 100
  );
}
export function validate(p: Purchase) {
  if (!p.supplier.trim() || !p.lines.length)
    return "Indiquez le fournisseur et au moins un article.";
  if (p.received_on && !p.invoice.trim() && !p.delivery.trim())
    return "Renseignez le numéro de facture ou de BL.";
  if (
    p.received_on &&
    (p.received_on < p.ordered_on || p.received_on > today())
  )
    return "Vérifiez la date de réception.";
  if (
    p.paid_on &&
    (!p.received_on || p.paid_on < p.received_on || p.paid_on > today())
  )
    return "Vérifiez la date de règlement.";
  if (p.received_on && total(p) <= 0)
    return "Le montant reçu doit être positif.";
  if (p.lines.some((l) => l.kind === "other" && !l.name.trim()))
    return "Précisez le produit acheté.";
  return "";
}
