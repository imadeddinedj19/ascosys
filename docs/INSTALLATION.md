# AscoSys 1.0 — Guide d'Installation

**Client :** EURL ASCO TRADING
**Application :** AscoSys 1.0 — CRM & Facturation
**Version du guide :** 1.0

Ce guide accompagne l'installation d'AscoSys 1.0 depuis une machine neuve jusqu'à un environnement de production opérationnel. Il est structuré en étapes numérotées ; suivez-les dans l'ordre. Aucune étape n'est optionnelle sauf mention contraire.

---

## 1. Vue d'ensemble

AscoSys 1.0 est une application web (Next.js 16 + Supabase) qui remplace le classeur Excel « Gestionnaire ASCO.xlsx ». Elle couvre :

- Catalogue clients, produits, formes de découpe, prix
- Devis / Proforma, Factures, Bons de livraison (PDF)
- Paiements et solde client
- File de production (Matin / Soir)
- Trésorerie, Situation client, Salaires

L'application se lance depuis un navigateur (Chrome, Edge, Firefox, Safari) et peut être hébergée :

- **En ligne (recommandé)** — sur Vercel, accessible depuis n'importe où
- **En local** — sur un poste Windows / macOS / Linux du bureau

## 2. Prérequis

| Élément | Version minimum | Où l'obtenir |
|---|---|---|
| Node.js | ≥ 20 LTS | https://nodejs.org |
| Compte Supabase | Free tier suffit | https://supabase.com |
| Navigateur | Chromium ≥ 120, Firefox ≥ 120, Safari ≥ 17 | — |
| Git (recommandé) | ≥ 2.40 | https://git-scm.com |
| Fichier `Gestionnaire ASCO.xlsx` | — | À placer dans `Documents\AscoSys\` (facultatif si départ à zéro) |

Sur Windows, **ne pas placer le dossier du projet dans OneDrive**. OneDrive synchronise les 400 000+ fichiers de `node_modules` et provoque des lenteurs et corruptions. Utilisez par exemple `C:\Users\<vous>\Dev\ascosys`.

## 3. Étape 1 — Créer le projet Supabase

Supabase est la base de données et le service d'authentification. Créer un projet prend une minute.

1. Aller sur https://supabase.com → **New project**.
2. Choisir un nom (par ex. `ascosys-prod`).
3. Définir un mot de passe fort pour la base de données (le noter — il sera nécessaire pour d'éventuels backups).
4. Choisir la région **Frankfurt (eu-central-1)** — la plus proche d'Alger.
5. Attendre ~1 minute que le projet soit prêt.

## 4. Étape 2 — Récupérer les clés API

Dans le tableau de bord Supabase :

1. Aller dans **Project Settings → API**.
2. Copier les trois valeurs suivantes :
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY`

À la racine du dossier projet, créer un fichier nommé `.env.local` contenant :

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
```

**IMPORTANT :** Ne jamais partager `SUPABASE_SERVICE_ROLE_KEY` ni pousser `.env.local` sur GitHub. La `service_role` key donne un accès administrateur complet à la base.

## 5. Étape 3 — Exécuter les migrations SQL

Les six migrations créent les tables, les vues et les fonctions atomiques de numérotation. Elles sont **à exécuter dans l'ordre**, une par une.

Dans Supabase : **SQL Editor → New query**. Pour chaque fichier ci-dessous :

1. Ouvrir le fichier dans le dossier `supabase/migrations/` du projet
2. Copier tout son contenu
3. Le coller dans l'éditeur SQL de Supabase
4. Cliquer sur **Run**
5. Passer au fichier suivant seulement si le précédent a réussi

| Ordre | Fichier | Ce qu'il crée |
|---|---|---|
| 1 | `0001_init.sql` | Schéma de base : clients, produits, ventes, paiements, salaires, caisse |
| 2 | `0002_upgrades.sql` | Trésorerie, solde d'ouverture, prix par client, vue `client_balance` |
| 3 | `0003_invoicing.sql` | Compteurs de factures / BL / proformas + fonctions RPC atomiques |
| 4 | `0004_products_traces.sql` | Restructuration produits, bucket de stockage `traces` |
| 5 | `0005_leads_queue.sql` | Prospects, proformas, file de production, bon de versement |
| 6 | `0006_facture_route.sql` | Table `fictive_prices` pour les factures / BL de route |

Les migrations sont idempotentes (peuvent être relancées sans casser les données existantes), mais l'ordre reste impératif car chacune dépend de la précédente.

## 6. Étape 4 — Créer un compte de connexion

Toujours dans Supabase :

1. Aller dans **Authentication → Users**.
2. Cliquer sur **Add user → Create new user**.
3. Renseigner un email et un mot de passe.
4. Cocher **Auto Confirm User** (sinon un email de confirmation est demandé).

Ce compte servira à se connecter à l'application.

## 7. Étape 5 — Installer les dépendances

Ouvrir un terminal (PowerShell sur Windows, Terminal sur macOS/Linux) et se placer dans le dossier du projet :

```bash
cd C:\Users\<vous>\Dev\ascosys
npm install
```

L'installation prend 2 à 5 minutes selon la connexion. Elle crée le dossier `node_modules/`.

## 8. Étape 6 — Importer les données (facultatif)

Si vous partez d'une base vide, cette étape importe l'intégralité du fichier `Gestionnaire ASCO.xlsx` : clients, produits, formes, prix et historique des ventes.

Placer le fichier Excel dans `Documents\AscoSys\Gestionnaire ASCO.xlsx`, puis :

```bash
npm run import               # importe si les tables sont vides
npm run import -- --reset    # vide les tables et ré-importe
```

Options utiles :

- `--file "chemin\vers\autre.xlsx"` — utilise un autre fichier source
- `--sheet "VENTES 2024"` — importe seulement une feuille

Les documents importés sont marqués `historique=true` : ils apparaissent dans la Situation client (historique complet) mais sont exclus du calcul du solde courant.

## 9. Étape 7 — Lancer l'application

### Mode développement (test)

```bash
npm run dev
```

Ouvrir http://localhost:3000 dans le navigateur. Se connecter avec le compte créé à l'étape 4.

### Mode production (poste local)

```bash
npm run build
npm run start
```

L'application est alors disponible sur http://localhost:3000 avec les optimisations de production.

### Déploiement en ligne — Vercel (recommandé)

1. Créer un compte gratuit sur https://vercel.com.
2. Cliquer sur **Add New → Project** et importer le dépôt GitHub.
3. Dans l'écran de configuration, ouvrir **Environment Variables** et ajouter les trois clés du fichier `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
4. Cliquer sur **Deploy**. Le déploiement prend 2 à 3 minutes.
5. Vercel fournit une URL du type `ascosys-xxxx.vercel.app`. Un nom de domaine personnalisé peut être ajouté ensuite.

Chaque `git push` sur la branche principale re-déploie automatiquement.

## 10. Vérification post-installation

Une fois connecté, vérifier dans l'ordre :

1. **Tableau de bord** — le chiffre d'affaires du mois et le top clients s'affichent.
2. **Clients** — la liste importée apparaît, la recherche fonctionne.
3. **Produits** — les produits sont liés à leur forme de découpe.
4. **Créer une facture test** — Ventes → Nouvelle facture → sélectionner un client → ajouter une ligne → sauvegarder → générer le PDF. Vérifier :
   - Numéro auto-incrémenté au format `N/YY`
   - TVA 19% correctement calculée
   - En-tête légal complet (RC, NIF, ART, NIS, CPA)
   - Si mode = espèces : droit de timbre présent
5. **Créer un paiement** — Paiements → Nouveau → le solde client se met à jour.
6. **Situation client** — sélectionner un client → chaque facture et paiement apparaît chronologiquement.

## 11. Mode démo (sans base de données)

Si `.env.local` est absent ou vide, l'application démarre en mode démonstration : authentification désactivée, données factices statiques. Utile pour prévisualiser l'interface avant la configuration Supabase. Une bannière jaune indique le mode démo.

## 12. Sauvegardes

Supabase effectue des sauvegardes automatiques quotidiennes sur les projets **Pro tier**. Sur le free tier, prévoir un export manuel régulier :

- Supabase → **Database → Backups** (Pro) ou
- `pg_dump` via l'onglet Connection String (Free)

Recommandation : passer sur Pro tier avant la mise en production réelle.

## 13. Dépannage — problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| `npm install` échoue | Version de Node.js < 20 | Installer Node.js 20 LTS depuis nodejs.org |
| Page blanche en dev | `.env.local` malformé | Vérifier les trois lignes, pas d'espaces autour de `=` |
| « Invalid API key » | Mauvaise `anon` key | Recopier depuis Supabase → Settings → API |
| PDF ne s'affiche pas | Route non lancée en SSR | Vérifier `serverExternalPackages: ["@react-pdf/renderer"]` dans `next.config.ts` |
| Numéro de facture en doublon | Compteur mal réinitialisé | Paramètres → Compteurs → régler la valeur `last` |
| Import Excel s'arrête | Fichier verrouillé (ouvert dans Excel) | Fermer Excel puis relancer |
| Sur Windows : lenteur extrême | Dossier dans OneDrive | Déplacer vers `C:\Users\<vous>\Dev\ascosys` |

## 14. Points importants à retenir

- **Ne jamais commiter `.env.local`** dans Git — il contient la `service_role` key.
- Les migrations sont **à exécuter en ordre strict** (0001 → 0006).
- Numérotation : Factures = `N/YY`, Bons = `N/MM/YY`. Réinitialisation dans Paramètres.
- Le **droit de timbre** est calculé automatiquement sur les factures espèces uniquement (barème algérien 2025/2026).
- La `SUPABASE_SERVICE_ROLE_KEY` est utilisée côté serveur uniquement (script d'import + certaines actions serveur). Elle ne doit **jamais** être exposée côté client.
- Le fichier `Gestionnaire ASCO.xlsx` reste la source de vérité historique — le conserver après l'import.

## 15. Support

Pour toute question technique lors de l'installation :

- Consulter `README.md` et `ARCHITECTURE.md` à la racine du dépôt.
- Les migrations SQL sont commentées : lire l'en-tête de chaque fichier explique ce qu'il crée.
- Documentation Supabase : https://supabase.com/docs
- Documentation Next.js 16 : https://nextjs.org/docs

---

*Fin du guide.*
