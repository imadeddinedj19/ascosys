"use client";

import { useSyncExternalStore, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  Scale,
  Settings,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectionBar } from "@/components/ui/selection-bar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
} from "@/components/ui/table";
import { useSelection } from "@/hooks/use-selection";
import { formatDZD, formatDate, todayISO } from "@/lib/format";
import type { Transaction, TransactionCategory } from "@/lib/supabase/types";
import {
  saveTransaction,
  deleteTransactions,
  type TransactionInput,
} from "./actions";

import {
  simulated,
  totals as computeTotals,
  type Movement,
} from "@/lib/ledger";
function subscribe(listener: () => void) {
  window.addEventListener("asco-local-purchases-v1", listener);
  return () => window.removeEventListener("asco-local-purchases-v1", listener);
}
function snapshot() {
  return sessionStorage.getItem("asco-local-purchases-v1") ?? "[]";
}
const emptyForm = (): TransactionInput => ({
  date: todayISO(),
  direction: "out",
  montant: "",
  category_id: "",
  tiers: "",
  reference: "",
  description: "",
});

export function TresorerieView({
  transactions: real,
  categories,
  preview,
}: {
  transactions: Movement[];
  preview: boolean;
  categories: TransactionCategory[];
}) {
  const raw = useSyncExternalStore(
    subscribe,
    preview ? snapshot : () => "[]",
    () => "[]",
  );
  const transactions = useMemo(
    () =>
      [...real, ...simulated(JSON.parse(raw))].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.created_at.localeCompare(a.created_at) ||
          a.id.localeCompare(b.id),
      ),
    [real, raw],
  );
  const [direction, setDirection] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [form, setForm] = useState<TransactionInput>(emptyForm());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (direction && t.direction !== direction) return false;
      if (filterCat && t.category_id !== filterCat && t.origin !== filterCat)
        return false;
      if (!q) return true;
      return [
        t.tiers,
        t.description,
        t.reference,
        t.origin,
        catById.get(t.category_id ?? "")?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [transactions, search, filterCat, direction, catById]);

  const sel = useSelection(filtered.filter((t) => !t.href).map((t) => t.id));

  const totals = useMemo(() => computeTotals(real), [real]);

  function set<K extends keyof TransactionInput>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  function pickCategory(id: string) {
    const cat = catById.get(id);
    setForm((f) => ({
      ...f,
      category_id: id,
      direction: cat && cat.direction !== "both" ? cat.direction : f.direction,
    }));
  }

  function openNew() {
    setEditing(null);
    setForm(emptyForm());
    setError(null);
    setOpen(true);
  }
  function openEdit(t: Transaction) {
    setEditing(t);
    setForm({
      date: t.date,
      direction: t.direction,
      montant: String(t.montant),
      category_id: t.category_id ?? "",
      tiers: t.tiers ?? "",
      reference: t.reference ?? "",
      description: t.description ?? "",
    });
    setError(null);
    setOpen(true);
  }
  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await saveTransaction(editing?.id ?? null, form);
      if (res.ok) setOpen(false);
      else setError(res.error);
    });
  }
  function bulkDelete() {
    if (!confirm(`Supprimer ${sel.count} transaction(s) ?`)) return;
    start(async () => {
      const res = await deleteTransactions(sel.selected);
      if (res.ok) sel.clear();
      else alert(res.error);
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trésorerie"
        description="Tous les encaissements et décaissements · Les écritures automatiques se gèrent dans leur rubrique d’origine."
        actions={
          <>
            <Link href="/parametres">
              <Button variant="outline" size="sm">
                <Settings className="size-4" /> Catégories
              </Button>
            </Link>
            <Button onClick={openNew}>
              <Plus className="size-4" /> Nouvelle transaction
            </Button>
          </>
        }
      />

      {preview && (
        <p className="text-sm text-warning">
          Les achats simulés sont identifiés et exclus des soldes réels. Les
          transactions manuelles sont réelles.
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard
          label="Total entrées"
          value={formatDZD(totals.inn)}
          icon={TrendingUp}
          accent="success"
        />
        <StatCard
          label="Total sorties"
          value={formatDZD(totals.out)}
          icon={TrendingDown}
          accent="danger"
        />
        <StatCard
          label="Solde net"
          value={formatDZD(totals.net)}
          icon={Scale}
          accent={totals.net >= 0 ? "success" : "warning"}
        />
      </div>

      <Card>
        <CardHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Registre des transactions</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Select
              aria-label="Sens"
              className="h-8 w-40"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
            >
              <option value="">Tous les flux</option>
              <option value="in">Entrées</option>
              <option value="out">Sorties</option>
            </Select>
            <Select
              className="h-8 w-48"
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
            >
              <option value="">Toutes les catégories</option>
              {[
                ...new Set(transactions.map((t) => t.origin).filter(Boolean)),
              ].map((label) => (
                <option key={label} value={label}>
                  {label} · auto
                </option>
              ))}
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-8 pl-9"
                placeholder="Rechercher…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-9">
                  <Checkbox
                    checked={sel.allChecked}
                    indeterminate={sel.someChecked}
                    onChange={sel.toggleAll}
                    aria-label="Tout sélectionner"
                  />
                </TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Tiers</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableEmpty colSpan={6}>Aucune transaction.</TableEmpty>
              ) : (
                filtered.map((t) => {
                  const cat = t.category_id ? catById.get(t.category_id) : null;
                  return (
                    <TableRow
                      key={t.id}
                      className={t.href ? "" : "cursor-pointer"}
                      onClick={() => {
                        if (!t.href) openEdit(t);
                      }}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {!t.href && (
                          <Checkbox
                            checked={sel.isSelected(t.id)}
                            onChange={() => sel.toggle(t.id)}
                            aria-label="Sélectionner"
                          />
                        )}
                      </TableCell>
                      <TableCell className="text-muted whitespace-nowrap">
                        {formatDate(t.date)}
                      </TableCell>
                      <TableCell>
                        {t.href ? (
                          <Link
                            className="text-primary font-medium hover:underline"
                            prefetch={false}
                            href={t.href}
                          >
                            {t.simulation ? "Simulation · " : ""}
                            {t.origin} ↗
                          </Link>
                        ) : cat ? (
                          <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                            <span
                              className="size-2 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            {cat.name}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted">
                        {t.tiers ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-[320px] whitespace-normal [overflow-wrap:anywhere] text-muted">
                        {t.description || "—"}
                        {t.reference && (
                          <div className="text-xs mt-1">{t.reference}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium whitespace-nowrap">
                        <span
                          className={
                            t.direction === "in"
                              ? "text-success"
                              : "text-danger"
                          }
                        >
                          {t.direction === "in" ? "+" : "−"}{" "}
                          {formatDZD(t.montant)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Modifier la transaction" : "Nouvelle transaction"}
        className="max-w-xl"
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="category_id">Catégorie</Label>
              <Select
                id="category_id"
                value={form.category_id ?? ""}
                onChange={(e) => pickCategory(e.target.value)}
              >
                <option value="">— Sans catégorie —</option>
                {categories
                  .filter((c) => c.active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="direction">Sens</Label>
              <Select
                id="direction"
                value={form.direction}
                onChange={(e) => set("direction", e.target.value)}
              >
                <option value="out">Sortie (dépense)</option>
                <option value="in">Entrée (recette)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="montant">Montant (DA) *</Label>
              <Input
                id="montant"
                inputMode="decimal"
                value={form.montant}
                onChange={(e) => set("montant", e.target.value)}
                required
                autoFocus
              />
            </div>
            <div>
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="tiers">Tiers / bénéficiaire</Label>
              <Input
                id="tiers"
                value={form.tiers ?? ""}
                onChange={(e) => set("tiers", e.target.value)}
                placeholder="Fournisseur, mécanicien…"
              />
            </div>
            <div>
              <Label htmlFor="reference">Référence</Label>
              <Input
                id="reference"
                value={form.reference ?? ""}
                onChange={(e) => set("reference", e.target.value)}
                placeholder="N° facture, chèque…"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Ex. entretien du véhicule"
                rows={2}
                value={form.description ?? ""}
                onChange={(e) => set("description", e.target.value)}
              />
            </div>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </Modal>

      <SelectionBar
        count={sel.count}
        noun="transaction"
        onClear={sel.clear}
        onDelete={bulkDelete}
        pending={pending}
      />
    </div>
  );
}
