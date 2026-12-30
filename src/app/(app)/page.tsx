import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowUpRight,
  Plus,
  Wallet,
  Users,
  Receipt,
  Banknote,
  Landmark,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { Rank } from "@/components/dashboard/rank";
import { formatDZD } from "@/lib/format";
import {
  period,
  presets,
  displayDate,
  type Query,
  type Period,
} from "@/lib/dashboard";
import { dashboard, products } from "@/lib/dashboard-data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata = { title: "Tableau de bord · AscoSys" };
const money = (n: number) => formatDZD(n / 100);
const pill =
  "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-surface-2";
const layout =
  "grid gap-4 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 min-[1400px]:grid-cols-3";
const title = "text-base font-semibold mb-4";
function delta(now: number, before: number) {
  if (!before) return now ? "Sans référence" : "Aucune activité";
  const pct = (100 * (now - before)) / Math.abs(before);
  return (
    pct.toLocaleString("fr-FR", {
      signDisplay: "exceptZero",
      maximumFractionDigits: 1,
    }) + " %"
  );
}
function Filters({ p }: { p: Period }) {
  const url = (key: string, source: string) =>
    "/?p=" +
    key +
    "&source=" +
    source +
    (key === "custom" ? "&from=" + p.from + "&to=" + p.to : "");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Vue d’ensemble
          </h2>
          <p className="text-sm text-muted mt-1">
            {displayDate(p.from)} – {displayDate(p.to)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <details className="relative">
            <summary className={pill + " cursor-pointer"}>
              Accès rapides ▾
            </summary>
            <div className="absolute left-0 mt-1 z-10 rounded-lg border p-1 bg-card shadow-lg w-52">
              {[
                ["Clients", "/clients"],
                ["Produits", "/produits"],
                ["Formes de découpe", "/formes"],
                ["Trésorerie", "/tresorerie"],
                ["Salaires", "/salaires"],
              ].map(([label, url]) => (
                <Link
                  className="block p-2 text-sm rounded hover:bg-surface-2"
                  key={url}
                  prefetch={false}
                  href={url}
                >
                  {label}
                </Link>
              ))}
            </div>
          </details>
          <Link prefetch={false} href="/paiements" className={pill}>
            <Wallet size={16} />
            Paiements
          </Link>
          <Link
            prefetch={false}
            href="/ventes/nouveau?type=bon"
            className={pill}
          >
            Nouveau BL
          </Link>
          <Link
            href="/ventes/nouveau?type=facture"
            className={
              pill +
              " bg-primary text-primary-foreground hover:bg-primary hover:brightness-110"
            }
          >
            <Plus size={16} />
            Nouvelle facture
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Période" className="flex flex-wrap gap-1">
          {Object.entries(presets).map(([key, label]) => (
            <Link
              key={key}
              href={url(key, p.source)}
              prefetch={false}
              scroll={false}
              aria-current={p.key === key ? "page" : undefined}
              className="rounded-md px-3 py-2 text-sm text-muted hover:bg-surface-2 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary aria-[current=page]:font-semibold"
            >
              {label}
            </Link>
          ))}
        </nav>
        <nav
          aria-label="Type de vente"
          className="inline-flex rounded-lg bg-surface-2 p-1"
        >
          {["facture", "bon"].map((s) => (
            <Link
              key={s}
              prefetch={false}
              scroll={false}
              href={url(p.key, s)}
              aria-current={p.source === s ? "page" : undefined}
              className="rounded-md text-sm px-3 py-2 aria-[current=page]:bg-card aria-[current=page]:shadow-sm aria-[current=page]:font-semibold"
            >
              {s === "bon" ? "Bons de livraison" : "Factures"}
            </Link>
          ))}
        </nav>
      </div>
      {p.key === "custom" && (
        <form
          key={p.from + p.to}
          action="/"
          className="flex flex-wrap gap-3 items-end"
        >
          <input type="hidden" name="p" value="custom" />
          <input type="hidden" name="source" value={p.source} />
          {(["from", "to"] as const).map((k) => (
            <label key={k} className="text-sm">
              {k === "from" ? "Du" : "Au"}
              <input
                name={k}
                required
                type="date"
                defaultValue={p[k]}
                min="1900-01-01"
                max={p.today}
                className="block rounded-md bg-surface border p-2"
              />
            </label>
          ))}
          <button className={pill}>Appliquer</button>
        </form>
      )}
    </div>
  );
}
function Failure() {
  return (
    <p role="alert" className="text-danger p-4 border rounded-lg">
      Données indisponibles. Actualisez la page pour réessayer.
    </p>
  );
}
async function ProductList({ p }: { p: Period }) {
  const items = await products(p).catch((e) => {
    console.error("dashboard products", e.message);
    return null;
  });
  return items ? (
    <Rank
      rows={items.value}
      quantities={items.qty.map((r) => ({ ...r, value: r.qty }))}
    />
  ) : (
    <Failure />
  );
}
async function Overview({ p }: { p: Period }) {
  const s = await dashboard(p).catch((e) => {
    console.error("dashboard summary", e.message);
    return null;
  });
  if (!s) return <Failure />;
  const invoice = p.source === "facture";
  const label = invoice ? "Factures TTC" : "BL TTC";
  const route = invoice ? "/factures" : "/bons-livraison";
  const name = (id: string) => s.names.get(id) ?? "Client sans nom";
  const metrics = [
    [
      invoice ? "Chiffre d’affaires TTC" : "Valeur des BL TTC",
      money(s.sales),
      delta(s.sales, s.previous),
      Receipt,
      route,
    ],
    [
      "Encaissements",
      money(s.paid),
      delta(s.paid, s.oldPaid) + " · tous clients",
      Wallet,
      "/paiements",
    ],
    ["Clients actifs", s.clients.size, "Sur la période", Users, "/clients"],
    [
      "Créances clients",
      money(s.totalDebt),
      "Hors soldes créditeurs",
      Banknote,
      "/paiements",
    ],
    [
      "Trésorerie",
      money(s.cash),
      "Solde du registre actuel",
      Landmark,
      "/tresorerie",
    ],
  ] as const;
  const costs = [...s.costs]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  return (
    <>
      <div className="metrics">
        {metrics.map(([caption, value, hint, Icon, href]) => (
          <Link
            key={caption}
            href={href}
            prefetch={false}
            className="metric bg-card"
          >
            <div className="flex gap-2 items-center text-[13px] text-muted">
              <Icon className="text-primary shrink-0" size={17} />
              {caption}
            </div>
            <div className="amount">
              {typeof value === "string" && value.endsWith(" DA") ? (
                <>
                  {value.slice(0, -3)} <small>DA</small>
                </>
              ) : (
                value
              )}
            </div>
            <div
              className={
                /^[+]/.test(hint)
                  ? "text-xs text-success"
                  : /^[-−]/.test(hint)
                    ? "text-xs text-danger"
                    : "text-xs text-muted"
              }
            >
              {hint}
            </div>
          </Link>
        ))}
      </div>
      <p className="text-xs text-muted">
        Variation par rapport au {displayDate(p.previous)} –{" "}
        {displayDate(p.previousEnd)}.{" "}
        {invoice ? "Factures seules" : "Bons seuls"}, hors brouillons,
        historique inclus. Encaissements toutes ventes confondues.
      </p>

      <section>
        <h3 className="mb-3 font-semibold">Suivi commercial</h3>
        <div className="activity-strip">
          {(
            [
              [
                "Devis validés",
                s.accepted,
                "Sur " + s.quotes + " devis",
                "/devis",
              ],
              [
                "Ventes",
                s.count,
                invoice ? "Factures" : "Bons de livraison",
                route,
              ],
              [
                "Commandes",
                s.orders,
                "En attente ou en cours",
                "/commande-en-instance",
              ],
              [
                "Clients débiteurs",
                s.debt.length,
                "Actuellement",
                "/paiements",
              ],
            ] as const
          ).map(([label, n, sub, href]) => (
            <Link key={label} href={href} prefetch={false}>
              <strong>{n}</strong>
              <span>
                {label}
                <small>{sub}</small>
              </span>
              <ArrowUpRight size={14} className="ml-auto shrink-0 text-muted" />
            </Link>
          ))}
        </div>
      </section>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
        <Card className="p-5 min-w-0">
          <h3 className="font-semibold">
            Ventes et encaissements{" "}
            <span className="text-sm text-muted font-normal">· DA</span>
          </h3>
          <RevenueChart data={s.points} label={label} />
        </Card>
        <Card className="p-5 min-w-0 max-h-[440px] overflow-auto">
          <h3 className={title}>Top 10 clients · TTC</h3>
          <Rank
            rows={[...s.clients]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10)
              .map(([id, value]) => ({ name: name(id), value }))}
          />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer">
              Clients sans nouvel achat ({s.inactive.length})
            </summary>
            <p className="text-xs text-muted my-2">
              Actifs sur la période précédente uniquement, pour le type
              sélectionné.
            </p>
            {s.inactive.map((id) => (
              <p key={id}>{name(id)}</p>
            ))}
          </details>
        </Card>
      </div>
      <div className={layout}>
        <Card className="p-5 min-w-0">
          <h3 className={title}>Top 10 produits</h3>
          <Suspense fallback={<p>Calcul des ventes…</p>}>
            <ProductList p={p} />
          </Suspense>
        </Card>
        <Card className="p-5 min-w-0">
          <h3 className={title}>Créances à suivre · actuelles</h3>
          <Rank
            empty="Aucun solde débiteur"
            rows={s.debt.slice(0, 10).map((b) => ({
              name: b.company_name,
              value: Math.round(b.solde * 100),
            }))}
          />
          <Link
            className="inline-block mt-5 text-sm text-primary"
            href="/paiements"
            prefetch={false}
          >
            Voir tous les soldes →
          </Link>
          <div className="border-t mt-4 pt-3 space-y-2 text-sm">
            <p>Crédits clients · {money(s.credits)}</p>
            <p className="font-semibold">
              Solde net · {money(s.totalDebt - s.credits)}
            </p>
          </div>
        </Card>
        <Card className="p-5 min-w-0">
          <h3 className={title}>Sorties de trésorerie</h3>
          <p className="mb-4 text-xl font-semibold">
            {money(costs.reduce((sum, c) => sum + c.value, 0))}
          </p>
          <Rank rows={costs} />
        </Card>
      </div>
    </>
  );
}
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const p = period(await searchParams);
  return (
    <div className="space-y-5">
      <Filters p={p} />
      {p.invalid ? (
        <p role="alert">
          Choisissez une période valide de 366 jours maximum, sans date future.
        </p>
      ) : !isSupabaseConfigured() ? (
        <p>
          Mode démonstration · Connectez Supabase pour afficher les indicateurs.
        </p>
      ) : (
        <Suspense
          key={p.key + p.from + p.to + p.source}
          fallback={
            <p role="status" className="p-5 animate-pulse">
              Actualisation des indicateurs…
            </p>
          }
        >
          <Overview p={p} />
        </Suspense>
      )}
    </div>
  );
}
