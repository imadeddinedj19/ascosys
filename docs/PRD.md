# AscoSys 1.0 — Product Requirements Document

**Client:** EURL ASCO TRADING (ASCO Trading Group)
**Location:** Route Khraycia, Douera, Alger, Algeria
**Sector:** B2B custom PVC / PET packaging manufacturer (die-cut boxes, lids, trays)
**Document version:** 1.0
**Status:** CRM module — release candidate, ready for production review
**Locale:** French UI · Currency DZD · VAT 19% · Algerian fiscal rules

---

## 1. Executive Summary

AscoSys 1.0 replaces the fragile 45-tab Google Sheet (`Gestionnaire ASCO.xlsx`) that has been running the entire operations of EURL ASCO TRADING. The v1.0 scope covers the **CRM + Invoicing + Light-Production** perimeter: client directory, product & die-cut mould catalogue, quote-to-cash cycle (Prospect → Devis → Facture / BL → Paiement → Solde), production queue, cash ledger, per-client statements, and payroll tracking.

The system is a Next.js 16 web application backed by Supabase (Postgres + Auth). It can be deployed to Vercel or run locally on any Windows / macOS / Linux machine with Node.js 20+.

## 2. Business Context & Problem Statement

The client currently manages the entire business — clients, products, prices, invoices, delivery notes, payments, cash, payroll — inside a single 45-tab Excel/Google Sheet. That approach has hit its ceiling:

- **Fragile:** one wrong formula corrupts the whole book.
- **Not shareable:** cannot be safely opened by two people at once.
- **No traceability:** no audit trail on who changed what.
- **No PDFs:** invoices and delivery notes are rebuilt manually.
- **No AR view:** client balances have to be recomputed by hand.
- **No fiscal automation:** droit de timbre is calculated in a side-cell.

AscoSys 1.0 solves this by giving the business a proper database, atomic invoice numbering, automatic PDF generation, live client balances, and a French UI that mirrors the existing vocabulary so the staff does not have to relearn anything.

## 3. Goals & Non-Goals

### 3.1 Goals (in scope for 1.0)
- Replace the Google Sheet as the day-to-day operating system of the company.
- Issue legally-compliant Algerian invoices (Facture) and delivery notes (Bon de Livraison) as PDFs.
- Automate droit de timbre (stamp duty) on cash invoices per the 2025/2026 barème.
- Track client balances (Accounts Receivable) live, including opening balances.
- Manage the production queue across two shifts (Matin / Soir).
- Track cash movements (Trésorerie) with categories and running balance.
- Track payroll: monthly accrual, advances, actual payments, remaining due.
- Import 100% of the existing Excel data as historical records.

### 3.2 Non-Goals (future phases)
- Multi-user roles with fine-grained permissions (single admin role in v1.0).
- Windows / iOS desktop apps (planned via Tauri / SwiftUI in v2).
- Full manufacturing ERP (production runs, quality records, BOM, equipment).
- Email dispatch of invoices, payment gateway integration.
- Multi-company / multi-tenant support.

## 4. User Personas

| Persona | Role | Primary usage |
|---|---|---|
| **Owner / Admin** | Runs the business | All modules, especially Dashboard, Situation client, Trésorerie |
| **Commercial** | Sales & invoicing | Prospects, Devis, Factures, Bons de livraison, Paiements |
| **Atelier lead** | Production planner | Commande en instance (drag & drop queue) |
| **Accountant (external)** | Fiscal & payroll | Salaires, Trésorerie, Situation client PDFs |

In v1.0 all personas share one admin account. Role separation is a v2 feature.

## 5. Functional Scope — Modules

Modules are grouped under six navigation sections; each entry lists the route and the core capability.

### 5.1 Général
- **Tableau de bord** `/` — monthly revenue chart, top clients, outstanding balances summary.

### 5.2 Catalogue
- **Clients** `/clients` — client directory with three legal types: `entreprise` / `artisan` / `particulier`, holding RC, NIF, ART, NIS or Carte artisan.
- **Produits** `/produits` — product catalogue linked to a die-cut form; supports uploading a trace PDF per product (Supabase Storage bucket `traces`).
- **Formes de découpe** `/formes` — die-cut mould catalogue (dimensions, nb de poses, laize utilisée, poids par feuille, storage location).
- **Tarification** `/tarification` — price list per product, per-client override, history of price changes (`valid_from`).

### 5.3 Commercial
- **Prospects** `/prospects` — sales pipeline: `nouveau` → `en_discussion` → `gagne` / `perdu`.
- **Devis / Proforma** `/devis` — quote editor with line items and acomptes (deposits). The **Valider** action atomically converts a proforma into a client + products + production orders and carries deposits into the client's payment history.
- **Factures** `/factures` — invoices list; editor at `/ventes/nouveau?type=facture`.
- **Bons de livraison** `/bons-livraison` — delivery notes list; editor at `/ventes/nouveau?type=bon`.
- **Paiements & Solde** `/paiements` — payment journal and client balance ledger (with editable opening balance).

### 5.4 Production
- **Commande en instance** `/commande-en-instance` — two-column production queue (Matin / Soir) with drag-and-drop reorder and shift move; touch-friendly button fallback.

### 5.5 Finances
- **Trésorerie** `/tresorerie` — categorised cash ledger (in / out), running balance, per-category totals.
- **Situation client** `/situation-client` — per-client chronological account statement with "Report à nouveau", debit / credit columns, running balance and PDF export.
- **Salaires** `/salaires` — payroll: monthly accrual, advances, payments, reste-à-payer per employee.

### 5.6 Système
- **Paramètres** `/parametres` — transaction categories management and invoice/BL counter reset.

## 6. PDF Deliverables

All PDFs are generated server-side via `@react-pdf/renderer` and streamed as binary responses. Legal header on every PDF: company name, address, RC, NIF, ART, NIS, CPA bank details.

| Route | Document | Notes |
|---|---|---|
| `/facture?id=...` | Facture (invoice) | Prices, TVA line, droit de timbre line if espèces, total TTC |
| `/bon-livraison?id=...` | Bon de Livraison | Two variants: BL of an invoiced order (qty only) or standalone priced BL |
| `/devis/[id]/pdf` | Proforma / Devis | "PROFORMA" watermark |
| `/situation-client/pdf` | Account statement | Chronological, running balance |
| `/versement?payment=...` or `?deposit=...` | Bon de versement | Receipt for a payment or prospect deposit |

Client header adapts to client type: `entreprise` shows RC/NIF/ART/NIS, `artisan` shows Carte artisan number, `particulier` shows no fiscal IDs.

## 7. Data Model

All entities live in Postgres via Supabase. Six migration files, run in order 0001 → 0006 in the Supabase SQL Editor.

### 7.1 Entity list

| # | Table / View | Purpose |
|---|---|---|
| 1 | `profiles` | App user, linked to `auth.users` |
| 2 | `clients` | Client directory (3 legal types) |
| 3 | `formes` | Die-cut mould catalogue |
| 4 | `products` | Product catalogue linked to a forme, with optional trace PDF |
| 5 | `product_prices` | Prices, general or per-client override, history-enabled |
| 6 | `sales_documents` | Factures and Bons de livraison |
| 7 | `sales_document_lines` | Line items on a sales document |
| 8 | `payments` | Client payments journal |
| 9 | `caisse` | Legacy cash log (superseded by `transactions`, kept for history) |
| 10 | `employees` | Employee master data |
| 11 | `salary_entries` | Payroll movements: `accrual` / `avance` / `paiement` |
| 12 | `leaves` | Employee leave records |
| 13 | `transaction_categories` | Cash ledger categories, `in` / `out` / `both` |
| 14 | `transactions` | Cash ledger entries |
| 15 | `facture_counters` | Atomic invoice counter, per year |
| 16 | `bl_counters` | Atomic BL counter, per year + month |
| 17 | `proforma_counters` | Atomic proforma counter, per year |
| 18 | `prospects` | Sales pipeline leads |
| 19 | `proformas` | Devis / proforma header |
| 20 | `proforma_lines` | Devis line items |
| 21 | `prospect_deposits` | Acomptes recorded against a proforma |
| 22 | `order_queue` | Production backlog |
| 23 | `fictive_prices` | Per-client remembered prices for on-the-fly "facture / BL de route" |
| V1 | `client_balance` (view) | Solde ouverture + facturé − payé, excluding historique |
| V2 | `caisse_running` (view) | Running balance of the legacy caisse |
| V3 | `transactions_running` (view) | Running balance of `transactions` |
| F1 | `next_facture_numero()` | RPC — atomic `N/YY` |
| F2 | `next_bl_numero()` | RPC — atomic `N/MM/YY` |
| F3 | `next_proforma_numero()` | RPC — atomic `N/YY` |

### 7.2 Key domain types

```
ClientType          = entreprise | artisan | particulier
SalesDocumentType   = facture | bon
SalesDocumentStatut = brouillon | valide | paye
PaymentMode         = espece | cheque | virement
ProspectStatus      = nouveau | en_discussion | gagne | perdu
ProformaStatut      = brouillon | envoye | valide | refuse
OrderShift          = matin | soir
OrderStatut         = en_attente | en_cours | termine | livre
SalaryEntryType     = accrual | avance | paiement
TransactionDirection= in | out
```

### 7.3 Entity detail

**profiles** — id (FK auth.users), full_name, role (default `admin`), created_at.

**clients** — company_name, contact_person, client_type, RC, carte_artisan, NIF, ART, NIS, address, phone, email, industry_type, notes, solde_ouverture, created_at.

**formes** — ref (unique), fournisseur, longueur, largeur, hauteur, hauteur_couvercle, longueur_forme, largeur_forme, nb_poses, laize_utilisee, poids_par_feuille, storage_location, notes.

**products** — name, ref, client_id, forme_id, trace (path in storage bucket `traces`), active.

**product_prices** — product_id, client_id (nullable — null = general price), prix_unitaire, valid_from. History-enabled: the most recent row wins for a given (product, client) pair.

**sales_documents** — numero, date, client_id, type (`facture` | `bon`), tva_rate (default 0.19), total_ht, total_tva, timbre, total_ttc, paiement_mode, statut, historique (excludes imported legacy docs from AR), notes.

**sales_document_lines** — document_id, product_id, designation, quantite, prix_unitaire, total_ht, position.

**payments** — client_id, document_id (optional), date, montant, mode, reference, note. `[AUTO-PAYE]` tag marks payments auto-created when a document moves to `paye`.

**transactions** — date, direction (`in`/`out`), montant, category_id, tiers, reference, description.

**employees** — name, role, salaire_mensuel, active.

**salary_entries** — employee_id, date, type (`accrual`/`avance`/`paiement`), montant, note. Reste-à-payer = Σ accrual − Σ (avance + paiement).

**prospects** — name, contact_person, phone, email, industry_type, notes, status, client_id (set when converted).

**proformas** — numero, prospect_id or client_id, date, tva_rate, total_ht, total_tva, total_ttc, statut, notes.

**proforma_lines** — proforma_id, product_id, designation, quantite, prix_unitaire, total_ht, position.

**prospect_deposits** — prospect_id, proforma_id, date, montant, mode, note.

**order_queue** — client_id, product_id, designation, quantite, laize_utilisee, date_prevue, shift (`matin`/`soir`), priority (int, lower = higher in list), statut, proforma_id, notes.

**fictive_prices** — (client_id, product_id) composite PK, prix_unitaire, updated_at. Remembers per-client prices for factures / BL de route generated on the fly without being persisted in `sales_documents`.

## 8. Business Rules (must-preserve)

1. **TVA:** default 19%; each document can override (some BLs are exempt with `tva_rate = 0`).
2. **Droit de timbre:** applies **only** to `type='facture'` AND `paiement_mode='espece'`. Progressive Algerian 2025/2026 barème:
   - 300 → 30 000 DA: ~1 DA per 100 DA tranche
   - 30 001 → 100 000 DA: ~1.5 DA per 100 DA tranche
   - > 100 000 DA: ~2 DA per 100 DA tranche
   - Every fraction of 100 DA counts as a full tranche. Rounded to nearest dinar.
3. **Invoice numbering** — atomic via `SECURITY DEFINER` RPCs:
   - Facture: `N/YY` (e.g. `21/26`), one counter per year
   - Bon de livraison: `N/MM/YY` (e.g. `40/07/26`), one counter per (year, month)
   - Proforma: `N/YY`, separate counter
   - The user sees a suggested next number in the form and may override it (for invoices issued outside the system).
4. **Historique flag:** imported legacy documents (`historique=true`) are excluded from `client_balance` (AR) but included in `situation-client` (full history view).
5. **Payment auto-reconciliation:** setting `statut='paye'` auto-creates a payment for the remaining amount, tagged `[AUTO-PAYE]`. Reverting removes it.
6. **BL "payé à la livraison":** the `paye_livraison` field on a BL inserts a payment immediately on save.
7. **Proforma → Client conversion (`validateProforma`):** one transactional server action creates the client, ensures products exist with the quoted price, creates `order_queue` entries, carries deposits into `payments`, and marks the prospect `gagne`.
8. **Per-client pricing:** when a product is picked in the sales editor, the client-specific override wins over the general price.
9. **Client type on PDFs:**
   - `entreprise` → RC, NIF, ART, NIS
   - `artisan` → Carte artisan
   - `particulier` → no fiscal IDs
10. **Salary model:** `Σ accrual − Σ (avance + paiement) = reste_a_payer`.

## 9. Non-Functional Requirements

- **Performance:** all pages must be interactive under 1 s on a broadband connection to a Supabase EU region (Frankfurt recommended for Algeria).
- **Availability:** target 99.5% (Supabase + Vercel SLAs).
- **Security:**
  - Supabase Auth (email + password), JWT cookie refreshed by middleware `src/proxy.ts`.
  - `SUPABASE_SERVICE_ROLE_KEY` is server-side only (import script and privileged server actions). Never sent to the browser.
  - RLS enabled on all tables; policy: authenticated users have full access (single-role in v1.0).
- **Locale:** French UI throughout, DZD currency with space-as-thousands-separator (custom formatter to avoid the Helvetica narrow-no-break-space issue in `@react-pdf/renderer`).
- **Browser support:** current Chromium, Firefox, Safari, Edge. No IE.
- **Demo mode:** if `.env.local` is missing, the app boots without a database (auth bypassed, static mock data) so the UI can be reviewed before Supabase is configured.

## 10. Tech Stack (pinned)

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js (App Router) | 16.2.10 |
| UI | React | 19.2.4 |
| Language | TypeScript | ^5 |
| Styling | Tailwind CSS v4 (CSS-first config) | ^4 |
| Database / Auth | Supabase (Postgres + Auth) | @supabase/ssr ^0.12, supabase-js ^2.110 |
| PDF | @react-pdf/renderer | ^4.5.1 |
| Charts | Recharts | ^3.9.2 |
| Icons | Lucide React | ^1.23 |
| Excel import | SheetJS (xlsx from cdn.sheetjs.com) | 0.20.3 |
| Runtime | Node.js | ≥ 20 |

Critical config: `next.config.ts` must set `serverExternalPackages: ["@react-pdf/renderer"]`. Middleware file is `src/proxy.ts` (Next 16 convention change from `middleware.ts`). Turbopack is the default dev bundler.

## 11. Deployment Options

- **Recommended:** Vercel (connect the GitHub repo, add three env vars in Vercel dashboard).
- **Alternative:** Any Node.js 20+ host (Railway, Fly.io, self-hosted). `npm run build && npm run start`.
- **Local:** Windows/macOS/Linux workstation. Recommended to keep the project folder **outside OneDrive** on Windows to avoid `node_modules` sync corruption.

## 12. Data Migration Plan

The Excel workbook `Gestionnaire ASCO.xlsx` is imported via `npm run import` (`scripts/import-sheet.ts`). Sheets covered:

| Sheet | → Table | Notes |
|---|---|---|
| CLIENT | clients | Fuzzy dedup on company_name |
| FORME BELHADJ | formes | ref, dimensions, poses |
| PRODUITS | products | Links forme_id by ref match |
| LISTE DES PRIX | product_prices | Matches product by designation |
| VENTES (all years) | sales_documents + sales_document_lines | Tagged `historique=true`, `[IMPORT-VENTES]` |

Flags: `--reset` (wipe then re-import) and `--sheet "<name>"` (single sheet). Of 579 imported VENTES documents, 43 with `N/YY` numeros were reclassified as `facture`; the remaining 536 as `bon`. All excluded from `client_balance`.

## 13. Success Criteria — Release Gate for CRM Module

The CRM module is considered production-ready when all of the following hold:

- [x] All 6 migrations apply cleanly on a fresh Supabase project.
- [x] `npm run build` completes with 0 errors (tsc + eslint + Next.js build).
- [x] All 17 authenticated routes return HTTP 200 in demo mode.
- [x] PDF routes render correctly against real Supabase data (facture, BL, proforma, situation client, versement).
- [x] Full Excel import completes on `Gestionnaire ASCO.xlsx` without error.
- [x] Client balance view matches manual reconciliation on a sample of 10 clients.
- [x] Droit de timbre is verified on 3 cash invoices spanning the three barème tranches.
- [x] Invoice numbering survives concurrent creation from two browser tabs (RPC collision test).

## 14. Future Roadmap (v2 and beyond)

- Windows desktop app via Tauri (same Next.js frontend, packaged).
- iOS app (SwiftUI or React Native) against the same Supabase API.
- Full manufacturing ERP: production runs, quality records, suppliers, materials / BOM, equipment maintenance.
- Multi-user roles (commercial / atelier / admin) with per-role RLS policies.
- Automated email dispatch of Facture PDFs to clients.
- Payment gateway integration (Stripe or Algerian equivalent).
- Multi-company / multi-tenant support.

## 15. Open Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Supabase free-tier limits | Service throttling | Move to Pro tier before rollout |
| Algerian fiscal barème changes | Timbre wrong | Barème isolated in `src/lib/fiscal.ts` — one-file fix |
| Client edits an invoice number that already exists | Duplicate numero | Editor validates against `sales_documents.numero` |
| OneDrive sync on Windows | node_modules corruption | Documented: keep folder in `C:\Users\...\Dev\ascosys` |
| Single admin role | No audit trail on who changed what | Roadmap: v2 role split + audit log |

---

*End of document.*
