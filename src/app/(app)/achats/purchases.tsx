"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Cylinder, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { formatDate, formatDZD, formatNumber } from "@/lib/format";
import {
  type Line,
  type Purchase,
  blank,
  newPurchase,
  description,
  unit,
  total,
  validate,
  today,
} from "@/lib/purchases";
import { save } from "./actions";

const field =
  "mt-1 block w-full min-w-0 rounded-md border bg-surface px-3 py-2 text-sm disabled:opacity-80";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm";
const key = "asco-local-purchases-v1";
const status = (p: Purchase) =>
  p.paid_on ? "Payé" : p.received_on ? "À payer" : "En commande";
const hasPlastic = (p: Purchase) => p.lines.some((l) => l.kind === "plastic");
const weight = (rows: Purchase[], k: "ordered" | "received") =>
  formatNumber(
    rows.reduce(
      (sum, p) =>
        sum +
        p.lines
          .filter((l) => l.kind === "plastic")
          .reduce((n, l) => n + Number(l[k]), 0),
      0,
    ),
    3,
  ) + " kg";
const qty = (l: Line) => description(l) + " · " + l.received + " " + unit(l);
function subscribe(listener: () => void) {
  window.addEventListener(key, listener);
  return () => window.removeEventListener(key, listener);
}
function snapshot() {
  return sessionStorage.getItem(key) ?? "[]";
}
function read(): Purchase[] {
  return JSON.parse(sessionStorage.getItem(key) ?? "[]");
}
export function Purchases({
  initial,
  plastic,
  preview,
}: {
  initial: Purchase[];
  plastic: boolean;
  preview: boolean;
}) {
  const router = useRouter();
  const raw = useSyncExternalStore(
    subscribe,
    preview ? snapshot : () => "[]",
    () => "[]",
  );
  const local: Purchase[] = JSON.parse(raw);
  const [draft, setDraft] = useState<Purchase | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const all = preview ? local : initial;
  const rows = all.filter(
    (p) =>
      (!plastic || hasPlastic(p)) &&
      (!filter || status(p) === filter) &&
      [p.supplier, p.invoice, p.delivery, ...p.lines.map(description)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const received = rows.filter((p) => p.received_on);
  const paid = rows.filter((p) => p.paid_on);
  const info = plastic
    ? [
        ["Bobines commandées", weight(rows, "ordered")],
        ["Poids reçu", weight(received, "received")],
        ["Commandes en attente", String(rows.length - received.length)],
      ]
    : [
        ["En commande", String(rows.length - received.length)],
        [
          "À payer",
          formatDZD(
            received
              .filter((p) => !p.paid_on)
              .reduce((a, p) => a + p.amount, 0),
          ),
        ],
        ["Achats réglés", formatDZD(paid.reduce((a, p) => a + p.amount, 0))],
      ];
  function open(p: Purchase) {
    setDraft(p);
    setError("");
  }
  async function submit(p: Purchase) {
    if (!p.received_on)
      p = { ...p, lines: p.lines.map((l) => ({ ...l, received: "" })) };
    const msg = validate(p);
    if (msg) return setError(msg);
    if (
      p.paid_on &&
      !window.confirm(
        (preview ? "Simuler" : "Confirmer") +
          " la sortie de " +
          formatDZD(total(p)) +
          " pour " +
          p.supplier +
          " ? Le règlement sera verrouillé.",
      )
    )
      return;
    setBusy(true);
    try {
      if (preview) {
        const current = read();
        if ((current.find((r) => r.id === p.id)?.revision ?? 0) !== p.revision)
          return setError("Achat déjà modifié.");
        const norm = (s: string) => s.trim().toLowerCase();
        if (
          current.some(
            (r) =>
              r.id !== p.id &&
              norm(r.supplier) === norm(p.supplier) &&
              ((norm(p.invoice) && norm(r.invoice) === norm(p.invoice)) ||
                (norm(p.delivery) && norm(r.delivery) === norm(p.delivery))),
          )
        )
          return setError("Justificatif déjà enregistré.");
        const updated = [
          { ...p, amount: total(p), revision: p.revision + 1 },
          ...current.filter((r) => r.id !== p.id),
        ];
        sessionStorage.setItem(key, JSON.stringify(updated));
        window.dispatchEvent(new Event(key));
      } else {
        const result = await save(p);
        if (result) return setError(result);
        router.refresh();
      }
      setDraft(null);
      setFilter("");
      setSearch("");
    } catch {
      setError(
        "Enregistrement impossible. Vérifiez la liste avant de réessayer.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <div>
          <h2 className="text-2xl font-semibold">
            {plastic ? "Matière première" : "Achats"}
          </h2>
          <p className="text-sm text-muted">
            {plastic
              ? "Bobines de plastique · Laize, épaisseur et poids réel"
              : "Commandes fournisseurs, réceptions et règlements"}
          </p>
        </div>
        <Button onClick={() => open(newPurchase())}>
          <Plus />
          Nouvel achat
        </Button>
      </div>
      {preview && (
        <p className="text-sm text-warning bg-warning/10 rounded-lg p-3">
          Simulation locale · Achats conservés dans cet onglet seulement. Aucun
          débit réel. Sorties simulées :{" "}
          {formatDZD(
            all.filter((p) => p.paid_on).reduce((a, p) => a + p.amount, 0),
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <input
          className={field + " mt-0 max-w-xs"}
          aria-label="Rechercher"
          placeholder="Fournisseur, article, facture, BL…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {["", "En commande", "À payer", "Payé"].map((v) => (
          <Button
            variant={filter === v ? "default" : "secondary"}
            key={v}
            onClick={() => setFilter(v)}
          >
            {v || "Tous"}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 xl:grid-cols-3">
        {info.map(([label, value]) => (
          <Card className="p-4" key={label}>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>
      {!rows.length && (
        <Card className="grid justify-items-center text-center p-10 gap-3">
          {plastic ? (
            <Cylinder className="text-primary" />
          ) : (
            <ShoppingCart className="text-primary" />
          )}
          <h3 className="font-semibold">
            {search || filter
              ? "Aucun résultat"
              : plastic
                ? "Aucune commande de bobines"
                : "Aucun achat"}
          </h3>
          <p className="text-sm text-muted">
            Enregistrez une commande ou une livraison déjà reçue.
          </p>
        </Card>
      )}
      {rows.map((p) => (
        <Card key={p.id} className="p-5 space-y-3 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap justify-between items-start gap-3">
            <div>
              <p className="text-xs text-muted">
                {formatDate(p.ordered_on)} · {status(p)}
              </p>
              <h3 className="font-semibold text-lg">{p.supplier}</h3>
            </div>
            <div>
              <strong>{formatDZD(p.amount)}</strong>
              <p className="text-xs text-muted">
                {p.received_on ? "Total de l’achat" : "Estimation"} · TVA{" "}
                {p.vat} %
              </p>
            </div>
          </div>
          {p.lines.map((l, i) => (
            <div
              key={i}
              className="border-t pt-2 flex flex-wrap justify-between gap-2 text-sm"
            >
              <span>
                {description(l)} · {formatDZD(Number(l.price))}/{unit(l)}
              </span>
              <span>
                {l.ordered} {unit(l)} commandés{" "}
                {p.received_on &&
                  " → " +
                    l.received +
                    " " +
                    unit(l) +
                    " reçus (écart " +
                    formatNumber(Number(l.received) - Number(l.ordered), 3) +
                    " " +
                    unit(l) +
                    ")"}
              </span>
            </div>
          ))}
          <div className="flex flex-wrap gap-3 items-center text-sm text-muted">
            {p.received_on && <span>Reçu le {formatDate(p.received_on)}</span>}
            {p.invoice && <span>Facture {p.invoice}</span>}
            {p.paid_on && <span>Payé le {formatDate(p.paid_on)}</span>}
            {!p.paid_on && (
              <Button
                className="ml-auto"
                onClick={() =>
                  open(p.received_on ? { ...p, paid_on: today() } : p)
                }
              >
                {p.received_on
                  ? "Enregistrer le paiement"
                  : "Modifier / Réceptionner"}
              </Button>
            )}
          </div>
          {p.delivery && (
            <details className="text-sm">
              <summary className="cursor-pointer">
                BL {p.delivery} ·{" "}
                {p.invoice ? "Quantités seules" : "Détail valorisé"}
              </summary>
              {p.lines.map((l, i) => (
                <p key={i}>
                  {p.received_on
                    ? qty(l)
                    : description(l) + " · " + l.ordered + " " + unit(l)}
                  {!p.invoice && " × " + formatDZD(Number(l.price))}
                </p>
              ))}
              {!p.invoice && <strong>{formatDZD(p.amount)}</strong>}
            </details>
          )}
        </Card>
      ))}
      {draft && (
        <Editor
          initial={draft}
          busy={busy}
          plastic={plastic}
          error={error}
          close={() => {
            if (!busy) setDraft(null);
          }}
          submit={submit}
        />
      )}
    </div>
  );
}

function Editor({
  initial,
  busy,
  plastic,
  error,
  close,
  submit,
}: {
  initial: Purchase;
  busy: boolean;
  plastic: boolean;
  error: string;
  close: () => void;
  submit: (p: Purchase) => void;
}) {
  const [p, set] = useState(initial);
  const locked = !!initial.received_on;
  const update = (patch: Partial<Purchase>) => set({ ...p, ...patch });
  const line = (i: number, patch: Partial<Line>) =>
    update({
      lines: p.lines.map((l, j) => (i === j ? { ...l, ...patch } : l)),
    });
  return (
    <Modal
      open
      onClose={close}
      title={
        locked
          ? "Régler l’achat"
          : p.revision
            ? "Suivi de commande"
            : "Nouvel achat"
      }
      className="max-w-4xl"
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit(p);
        }}
      >
        <fieldset disabled={busy || locked} className="space-y-4 min-w-0">
          <div className={grid}>
            <label>
              Fournisseur
              <input
                className={field}
                required
                value={p.supplier}
                onChange={(e) => update({ supplier: e.target.value })}
              />
            </label>
            <label>
              Date de commande
              <input
                className={field}
                type="date"
                required
                max={today()}
                value={p.ordered_on}
                onChange={(e) => update({ ordered_on: e.target.value })}
              />
            </label>
            <label>
              État
              <select
                className={field}
                value={p.received_on ? "received" : "ordered"}
                onChange={(e) =>
                  update({
                    received_on: e.target.value === "received" ? today() : null,
                    paid_on: null,
                  })
                }
              >
                <option value="ordered">En commande</option>
                <option value="received">Reçu</option>
              </select>
            </label>
            {p.received_on && (
              <label>
                Date de réception
                <input
                  className={field}
                  type="date"
                  required
                  min={p.ordered_on}
                  max={today()}
                  value={p.received_on}
                  onChange={(e) =>
                    update({
                      received_on: e.target.value || null,
                      paid_on: null,
                    })
                  }
                />
              </label>
            )}
            <label>
              N° facture
              <input
                className={field}
                value={p.invoice}
                onChange={(e) => update({ invoice: e.target.value })}
              />
            </label>
            <label>
              N° bon de livraison
              <input
                className={field}
                value={p.delivery}
                onChange={(e) => update({ delivery: e.target.value })}
              />
            </label>
            <label>
              TVA sur le prix saisi (%)
              <input
                type="number"
                step=".01"
                required
                min="0"
                max="100"
                className={field}
                value={p.vat}
                onChange={(e) => update({ vat: e.target.value })}
              />
            </label>
          </div>
          <p className="text-sm text-muted">
            À réception, indiquez une facture, un BL ou les deux. Avec facture,
            le BL affiche uniquement les quantités. Saisissez 0 % si les prix
            incluent déjà la taxe.
          </p>
          {p.lines.map((l, i) => {
            const numeric = (
              key: "width" | "microns" | "price" | "ordered" | "received",
              label: string,
            ) => (
              <label>
                {label}
                <input
                  className={field}
                  type="number"
                  required
                  step={key === "price" ? "0.01" : "0.001"}
                  min={key === "received" ? 0 : key === "price" ? 0.01 : 0.001}
                  value={l[key]}
                  onChange={(e) => line(i, { [key]: e.target.value })}
                />
              </label>
            );
            return (
              <div key={i} className="rounded-lg bg-surface-2 p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <strong>Article {i + 1}</strong>
                  {p.lines.length > 1 &&
                    !(
                      plastic &&
                      l.kind === "plastic" &&
                      p.lines.filter((r) => r.kind === "plastic").length === 1
                    ) && (
                      <Button
                        aria-label="Retirer cet article"
                        variant="ghost"
                        type="button"
                        onClick={() =>
                          update({ lines: p.lines.filter((_, j) => i !== j) })
                        }
                      >
                        <Trash2 />
                      </Button>
                    )}
                </div>
                <div className={grid}>
                  <label>
                    Type
                    <select
                      className={field}
                      disabled={
                        plastic &&
                        l.kind === "plastic" &&
                        p.lines.filter((r) => r.kind === "plastic").length === 1
                      }
                      value={l.kind}
                      onChange={(e) =>
                        line(i, {
                          ...blank(),
                          kind: e.target.value as Line["kind"],
                        })
                      }
                    >
                      <option value="plastic">Bobine plastique</option>
                      <option value="carton">Carton</option>
                      <option value="other">Autre</option>
                    </select>
                  </label>
                  {l.kind === "plastic" ? (
                    <>
                      {numeric("width", "Laize (mm)")}
                      {numeric("microns", "Épaisseur (µm)")}
                    </>
                  ) : (
                    <label>
                      Désignation
                      <input
                        required={l.kind === "other"}
                        className={field}
                        value={l.name}
                        onChange={(e) => line(i, { name: e.target.value })}
                      />
                    </label>
                  )}
                  {numeric("ordered", "Commandé (" + unit(l) + ")")}
                  {p.received_on &&
                    numeric("received", "Reçu (" + unit(l) + ")")}
                  {numeric("price", "Prix unitaire (DA/" + unit(l) + ")")}
                </div>
                {p.received_on && l.received && (
                  <p className="text-sm">
                    Écart :{" "}
                    {formatNumber(Number(l.received) - Number(l.ordered), 3)}{" "}
                    {unit(l)}
                  </p>
                )}
              </div>
            );
          })}
          {!locked && (
            <Button
              type="button"
              variant="secondary"
              disabled={p.lines.length >= 200}
              onClick={() => update({ lines: [...p.lines, blank()] })}
            >
              <Plus />
              Ajouter un article
            </Button>
          )}
        </fieldset>
        {p.received_on && (
          <div className={grid}>
            {!locked && (
              <label>
                Règlement
                <select
                  className={field}
                  value={p.paid_on !== null ? "paid" : "due"}
                  onChange={(e) =>
                    update({
                      paid_on: e.target.value === "paid" ? today() : null,
                    })
                  }
                >
                  <option value="due">Non payé</option>
                  <option value="paid">Payé</option>
                </select>
              </label>
            )}
            {p.paid_on !== null && (
              <label>
                Date de paiement
                <input
                  className={field}
                  required
                  type="date"
                  min={p.received_on}
                  max={today()}
                  value={p.paid_on ?? ""}
                  onChange={(e) => update({ paid_on: e.target.value })}
                />
              </label>
            )}
          </div>
        )}
        <p className="text-lg font-semibold">
          {p.received_on ? "Total reçu" : "Estimation"} · {formatDZD(total(p))}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 flex-wrap">
          <Button type="button" variant="secondary" onClick={close}>
            Annuler
          </Button>
          <Button
            disabled={
              busy ||
              (!!p.received_on && !total(p)) ||
              (plastic && !hasPlastic(p))
            }
          >
            {busy
              ? "Enregistrement…"
              : p.paid_on
                ? "Confirmer le paiement"
                : p.received_on
                  ? "Valider la réception"
                  : "Enregistrer la commande"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
