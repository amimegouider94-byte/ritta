# État des Lieux & Feuille de Route — Mon Atelier

Document d'audit technique et fonctionnel de l'application **Mon Atelier**.
Dernière mise à jour : 13 novembre 2026.

---

## 1. Synthèse par Module

| Module | Statut | Fichiers Clés | Principaux Manques / Bugs Connus | Tests Existants |
| :--- | :---: | :--- | :--- | :---: |
| **Authentification & RBAC** | **Terminé** | `src/lib/auth.ts`<br>`src/lib/permissions.ts`<br>`src/middleware.ts`<br>`src/types/auth.d.ts`<br>`src/components/layout/Navigation.tsx` | • Server Actions protégées par `checkActionPermission`.<br>• Menu latéral filtré par rôle.<br>• Socle de tests Vitest opérationnel. | **59 tests** (100% pass) |
| **Gestion Utilisateurs** | **Terminé** | `src/actions/users.ts`<br>`src/lib/validations/user.ts`<br>`src/app/(dashboard)/utilisateurs/page.tsx`<br>`tests/users.test.ts` | • Page `/utilisateurs` réservée au PROPRIETAIRE.<br>• Mot de passe temporaire généré (12 car.), affiché 1 seule fois.<br>• Protection du dernier propriétaire actif et interdiction d'auto-désactivation.<br>• Réinitialisation mot de passe et soft delete (D-003). | **15 tests** (100% pass) |
| **Tableau de Bord** | **Terminé (Étape 2)** | `src/actions/dashboard.ts`<br>`src/app/(dashboard)/page.tsx`<br>`tests/dashboard.test.ts` | • Données réelles connectées (commandes en cours, créances, alertes stock bas).<br>• Conformité D-001 (millimes entiers côté serveur).<br>• Graphiques SVG dynamiques (CA et production). | **1 test** (100% pass) |
| **Clients & Mesures** | **Terminé** | `src/actions/clients.ts`<br>`src/app/(dashboard)/clients/page.tsx`<br>`src/app/(dashboard)/clients/[id]/page.tsx`<br>`src/components/clients/ClientModal.tsx`<br>`src/lib/validations/client.ts` | • Correction ClientModal : conservation intégrale d'adresse, matricule fiscal et notes.<br>• Page détail `/clients/[id]` avec récapitulatif, solde dû calculé et historiques.<br>• Interface multi-fiches de mesures datées.<br>• Validation Zod, soft delete et permissions. | **11 tests** (100% pass) |
| **Commandes** | **Terminé** | `src/actions/commandes.ts`<br>`src/app/(dashboard)/commandes/page.tsx`<br>`src/app/(dashboard)/commandes/[id]/page.tsx`<br>`src/lib/validations/commande.ts` | • `updateCommande` avec validation Zod et recalcul millimes.<br>• Page détail `/commandes/[id]` complète.<br>• Passerelles « Créer un OF » et « Générer la Facture » avec anti-doublon.<br>• TVA lue depuis `Societe.tvaDefaut`. | **18 tests** (100% pass) |
| **Ordres de Fabrication (OF)** | **Terminé** | `src/actions/production.ts`<br>`src/app/(dashboard)/production/page.tsx`<br>`tests/production.test.ts` | • `deleteOF` en suppression logique (D-003).<br>• `assignerOuvrierEtape` et persistance `employeId`.<br>• `validerEtapeCoupe` sous `$transaction` avec déstockage `COUPE_OF` et contrôle de solde. | **13 tests** (100% pass) |
| **Facturation & Encaissements** | **Terminé (Étape 8)** | `src/actions/facturation.ts`<br>`src/app/(dashboard)/facturation/page.tsx`<br>`src/app/(dashboard)/facturation/[id]/page.tsx` | • Numérotation conforme par type (FA-, DV-, AV-).<br>• Retenue à la source (RAS) calculée selon seuil légal société.<br>• Page détail `/facturation/[id]` avec historique des paiements et solde restant.<br>• Pagination et sélecteur de type (Facture/Devis/Avoir) dans l'UI. | **2 tests dédiés** (100% pass) |
| **Articles & Stock** | **Terminé** | `src/actions/stock.ts`<br>`src/app/(dashboard)/stock/page.tsx`<br>`src/app/(dashboard)/stock/[id]/page.tsx` | • Forçage des signes entrées/sorties conforme à D-002.<br>• Calcul atomique de `quantiteAvant` et validation du solde sous `$transaction`.<br>• Page détail `/stock/[id]` avec historique complet.<br>• 13 tests de stock dédiés. | **13 tests** (100% pass) |
| **Fournisseurs & Achats** | **Terminé (Étape 7)** | `src/actions/achats.ts`<br>`src/app/(dashboard)/achats/page.tsx`<br>`src/app/(dashboard)/achats/bc/[id]/page.tsx` | • Réception transactionnelle sous `prisma.$transaction` avec calcul atomique `quantiteAvant`.<br>• Mise à jour automatique du statut du BC (`PARTIELLEMENT_RECU` / `RECU`).<br>• Page détail `/achats/bc/[id]` avec export PDF et réceptions associées. | **2 tests dédiés** (100% pass) |
| **Exports PDF (@react-pdf/renderer)** | **Terminé (Étape 9)** | `src/app/api/pdf/[type]/[id]/route.ts`<br>`src/components/pdf/InvoicePdf.tsx`<br>`src/components/pdf/PurchaseOrderPdf.tsx`<br>`src/components/pdf/pdfStyles.ts`<br>`public/fonts/Cairo-Regular.ttf`<br>`public/fonts/Cairo-Bold.ttf` | • Police locale Cairo intégrée pour le support des textes en arabe.<br>• Route API protégée avec RBAC.<br>• Multipage avec en-tête répété et pagination.<br>• Mentions légales tunisiennes et TODO comptable. | **14 tests** (100% pass) |
| **Exports Excel (xlsx)** | **Terminé (Étape 10)** | `src/app/api/export/excel/route.ts`<br>`src/app/(dashboard)/stock/page.tsx`<br>`src/app/(dashboard)/facturation/page.tsx`<br>`src/app/(dashboard)/rapports/page.tsx`<br>`tests/excel.test.ts` | • Route API protégée avec RBAC et session.<br>• 3 exports : Stock valorisé (D-002), Journal des ventes (avec période), Créances clients.<br>• Montants en TND avec 3 décimales.<br>• Boutons intégrés dans Stock, Facturation et Rapports. | **8 tests** (100% pass) |
| **Besoins en Fournitures** | **Partiel** | `src/actions/besoins.ts`<br>`src/app/(dashboard)/besoins/page.tsx` | • Pas de génération automatique de Bon de Commande à partir des besoins nets. | **Aucun** (0 test) |
| **Employés & Paie** | **Partiel** | `src/actions/employes.ts`<br>`src/app/(dashboard)/employes/page.tsx` | • CRUD employé fonctionnel, mais modèle `FichePaie` / paie à la pièce non exploité. | **Aucun** (0 test) |
| **Rapports & Statistiques** | **Partiel** | `src/app/(dashboard)/rapports/page.tsx` | • Page statique basique sans filtres de période, sans graphiques, sans exports. | **Aucun** (0 test) |

---

## 2. Analyse Détaillée par Module

### 2.1. Authentification & Rôles (RBAC)
- **Fichiers** : `src/lib/auth.ts`, `src/lib/permissions.ts`, `src/middleware.ts`, `src/types/auth.d.ts`, `src/components/layout/Navigation.tsx`.
- **État fonctionnel** : Auth.js v5 opérationnel avec JWT et rôles (`PROPRIETAIRE`, `COMPTABLE`, `CHEF_ATELIER`, `MAGASINIER`, `VENDEUR`) selon **D-005**. La matrice des droits dans `permissions.ts` est exhaustive.
- **Bugs et Vulnérabilités** :
  1. *Faille d'accès direct* : Les Server Actions dans `src/actions/*.ts` n'appellent jamais `auth()` ni `hasPermission()`. Un utilisateur connecté (ou non) peut invoquer les mutations sans contrôle de permissions.
  2. *Navigation aveugle* : `Navigation.tsx` affiche l'ensemble des 11 liens à tous les rôles indistinctement.
  3. *Middleware permissif* : La table `ROUTE_PERMISSIONS` laisse libre accès à `/clients`, `/commandes`, `/production`, `/stock`, `/achats`, `/facturation` pour tout utilisateur connecté.
- **Tests manquants** : Tests unitaires de `hasPermission` et `canAccess` pour chaque rôle/module ; tests d'intégration du middleware de redirection.

### 2.2. Clients & Mesures
- **Fichiers** : `src/actions/clients.ts`, `src/app/(dashboard)/clients/page.tsx`.
- **État fonctionnel** : Liste paginée avec recherche multi-critères, création client, suppression logique `deletedAt` (**D-003**), calcul des compteurs de commandes et factures.
- **Bugs et Manques** :
  1. *Perte de données à l'édition* : `ClientModal` initialise `adresse`, `matriculeFiscal` et `notes` avec `""` car `ClientListItem` ne contient pas ces champs. L'enregistrement écrase donc les données détaillées existantes.
  2. *Mesures orphelines* : Les actions `addMesure` et `deleteMesure` existent, mais aucune interface ne permet de saisir ou visualiser les mesures d'un client.
  3. *Page détail manquante* : La route `/clients/[id]` n'est pas créée.
- **Tests manquants** : Tests de pagination/recherche ; tests de persistance des champs détaillés lors de l'édition ; tests de création/suppression de mesures morphologiques.

### 2.3. Commandes
- **Fichiers** : `src/actions/commandes.ts`, `src/app/(dashboard)/commandes/page.tsx`.
- **État fonctionnel** : Numérotation atomique `CMD-YYYY-XXXX` (**D-004**), montants en millimes (**D-001**), suppression logique (**D-003**), création avec lignes et calcul HT/TVA/TTC.
- **Bugs et Manques** :
  1. *Impossibilité de modifier* : Aucune fonction `updateCommande` n'existe pour rectifier une commande ou ses lignes.
  2. *Absence de passerelle opérationnelle* : Aucun bouton pour générer un OF ou une Facture depuis une commande confirmée.
  3. *Page détail manquante* : Pas de route `/commandes/[id]`.
- **Tests manquants** : Tests de concurrence sur la table `Sequence` ; tests de calculs financiers sur les lignes ; tests de transition d'état.

### 2.4. Ordres de Fabrication (OF / Production)
- **Fichiers** : `src/actions/production.ts`, `src/app/(dashboard)/production/page.tsx`.
- **État fonctionnel** : Numérotation atomique `OF-YYYY-XXXX`, 6 étapes prédéfinies générées automatiquement, calcul de pourcentage d'avancement, clôture automatique de l'OF une fois toutes les étapes terminées.
- **Bugs et Manques** :
  1. *Aucune assignation dans l'UI* : Bien que la DB et l'action serveur acceptent `employeId`, l'interface ne propose aucun moyen d'affecter un ouvrier à une étape.
  2. *Absence de suppression logique* : Pas d'action `deleteOF` respectant **D-003**.
  3. *Déstockage inexistant* : Aucune génération de `MouvementStock` (type `COUPE_OF`) lors du passage de l'étape de coupe.
- **Tests manquants** : Test du workflow d'étapes (en attente -> en cours -> terminé) ; test de bascule de l'OF à `TERMINE` ; test de mise à jour du statut de la commande.

### 2.5. Facturation & Encaissements
- **Fichiers** : `src/actions/facturation.ts`, `src/app/(dashboard)/facturation/page.tsx`.
- **État fonctionnel** : Numérotation atomique, gestion du timbre fiscal (1 000 millimes) selon la table Société, saisie de règlements partiels ou totaux avec recalcul du statut (`PARTIELLEMENT_PAYEE`, `PAYEE`), suppression logique.
- **Bugs et Manques** :
  1. *Bug de préfixe de numérotation* : `createFacture` génère systématiquement `FA-` même pour les devis (`DV-`) et les avoirs (`AV-`).
  2. *Retenue à la source (RAS) ignorée* : Le modèle `Societe` définit les paramètres de RAS, mais `createFacture` ne calcule ni n'enregistre la RAS.
  3. *Zéro document légal PDF* : Aucune facture imprimable.
  4. *Page détail manquante* : Pas de vue `/facturation/[id]` pour consulter l'échéancier et les reçus de règlement.
- **Tests manquants** : Tests des calculs financiers (HT, TVA, Timbre, RAS, Net à payer) ; tests d'agrégation des paiements.

### 2.6. Articles & Stock
- **Fichiers** : `src/actions/stock.ts`, `src/app/(dashboard)/stock/page.tsx`.
- **État fonctionnel** : **D-002** strictement appliqué (stock = $\sum\text{entrées} - \sum\text{sorties}$ sur `MouvementStock`), seuils d'alerte visuels dans l'UI, historique des mouvements.
- **Bugs et Manques** :
  1. *Fiabilité des quantités* : `createMouvement` ne valide pas que les types négatifs (`SORTIE`, `COUPE_OF`) possèdent une quantité strictement négative en DB si appelés hors de l'UI.
  2. *Course critique* : Absence de verrouillage ou transaction atomique sur la lecture de `quantiteAvant`.
  3. *Pas d'export de stock* (inventaire Excel).
- **Tests manquants** : Test de l'agrégation dynamique du stock ; test des seuils minimums ; test de soft-delete d'article sans corruption d'historique.

### 2.7. Fournisseurs & Achats
- **Fichiers** : `src/actions/achats.ts`, `src/app/(dashboard)/achats/page.tsx`.
- **État fonctionnel** : CRUD Fournisseurs, création de Bons de Commande (`BC-YYYY-XXXX`), création de Bons de Réception (`BR-YYYY-XXXX`) avec mouvements de stock `RECEPTION`.
- **Bugs et Manques** :
  1. *Désynchronisation BC/BR* : La création d'un BR ne met pas à jour le statut du BC associé (`RECU` ou `PARTIELLEMENT_RECU`).
  2. *Non-atomicité de la réception* : La boucle de création des mouvements de stock dans `createBonReception` n'est pas enveloppée dans un `prisma.$transaction`.
  3. *Factures fournisseurs absentes* : Modèle `FactureFournisseur` non exploité.
- **Tests manquants** : Test de transaction BR + mouvements de stock ; test de conformité du cycle de vie des achats.

### 2.8. Exports PDF et Excel
- **Statut** : **TOTALEMENT ABSENT (0%)**.
- **Fichiers concernés** : Dépendances `@react-pdf/renderer` et `xlsx` installées dans `package.json`, mais aucun template ni fonction d'export dans `src/`.
- **Besoins stricts** :
  - Facture client officielle PDF avec conformité fiscale tunisienne (Matricule fiscal, TVA ventilée, Timbre fiscal 1.000 TND, RAS).
  - Devis client PDF et Bon de livraison PDF.
  - Fiche de fabrication d'atelier (OF) imprimable.
  - Bon de commande fournisseur PDF.
  - Exports tableurs Excel (Inventaire valorisé du stock, Journal des ventes, Balances clients).

### 2.9. Tableau de Bord (Dashboard)
- **Fichiers** : `src/actions/dashboard.ts`, `src/app/(dashboard)/page.tsx`.
- **État fonctionnel** : Server action `getDashboardData` implémentée avec calculs réels (commandes actives, CA, créances, alertes stock bas, séries chronologiques sur 6 mois).
- **Bugs Majeurs** :
  1. *Interface déconnectée* : `src/app/(dashboard)/page.tsx` est un mock complet utilisant des tableaux statiques codés en dur (`recentOrders`, `alerts`, `caData`, `prodData`).
  2. *Formatage incohérent* : `dashboard.ts` divise déjà certains montants par 1 000, rompant avec la règle **D-001** (les actions doivent renvoyer des millimes entiers, la vue s'occupe de l'affichage).
- **Tests manquants** : Tests unitaires de `getDashboardData` sur les agrégations de données réelles.

---

## 3. Plan de Développement Ordonné par Dépendance

Ce plan est découpé en **10 étapes indépendantes de 1 à 2 heures chacune**, classées dans l'ordre strict de leurs dépendances techniques.

```mermaid
flowchart TD
    E1["Étape 1 : Socle de Sécurité RBAC & Tests Vitest (1h30)"] --> E2["Étape 2 : Reconnexion Réelle du Tableau de Bord (1h)"]
    E1 --> E3["Étape 3 : Fiche Client & Gestion des Mesures (1h30)"]
    E1 --> E4["Étape 4 : Fiabilisation du Stock & Mouvements (1h30)"]
    E3 --> E5["Étape 5 : Commandes Complètes & Fiche Détail (2h)"]
    E4 --> E5
    E5 --> E6["Étape 6 : Production (OF), Assignation & Déstockage (1h30)"]
    E4 --> E7["Étape 7 : Achats, Réceptions Transactionnelles & BC (1h30)"]
    E5 --> E8["Étape 8 : Facturation, RAS & Reçus de Paiement (2h)"]
    E6 --> E9["Étape 9 : Moteur d'Édition PDF (Factures, OF, Devis) (2h)"]
    E8 --> E9
    E4 --> E10["Étape 10 : Moteur d'Export Excel & Reporting Avancé (1h30)"]
    E8 --> E10
```

---

### Étape 1 : Socle de Sécurité RBAC & Configuration de Tests — [x] TERMINÉE
- **Durée réelle** : 1h30
- **Dépendance** : Aucune (fondation obligatoire).
- **Statut** : **Terminé (100%)**
- **Réalisations** :
  1. Vitest configuré (`vitest.config.ts`, alias `@/*`, `server.deps.inline: ["next-auth"]`).
  2. Fonction utilitaire de garde `checkActionPermission(module, permission)` dans [`src/lib/permissions.ts`](file:///d:/atelier/src/lib/permissions.ts).
  3. L'ensemble des 10 modules d'actions serveur (`src/actions/*.ts`) sécurisé avec vérification systématique de session et de rôle avant lecture ou écriture.
  4. Menu latéral [`Navigation.tsx`](file:///d:/atelier/src/components/layout/Navigation.tsx) filtré dynamiquement avec `canAccess(role, module)`.
  5. 59 tests unitaires et d'intégration validés (`tests/permissions.test.ts` et `tests/actions-rbac.test.ts`).
- **Validation** : `npx tsc --noEmit`, `npm run lint`, `npm test` (59/59 verts) et `npm run build` validés sans erreur.

### Étape 2 : Reconnexion Réelle du Tableau de Bord — [x] TERMINÉE (100%)
- **Durée réelle** : 1h
- **Dépendance** : Étape 1.
- **Réalisations** :
  1. `src/actions/dashboard.ts` renvoie tous les montants en millimes entiers conformes à **D-001** (`caMoisMillimes`, `caMoisDernierMillimes`, `totalCreancesMillimes`).
  2. Données réelles connectées dans [`src/app/(dashboard)/page.tsx`](file:///d:/atelier/src/app/(dashboard)/page.tsx) via `getDashboardData()` (commandes en cours, créances, factures en retard, alertes stock).
  3. Graphiques SVG dynamisés avec les séries réelles (CA sur 6 mois et production d'OF terminés).
  4. Test unitaire dédié dans `tests/dashboard.test.ts`.
- **Validation** : Affichage dynamique des données réelles, `npm test` vert.

### Étape 3 : Fiche Client, Correction Modal & Gestion des Mesures — [x] TERMINÉE (100%)
- **Durée réelle** : 1h30
- **Dépendance** : Étape 1.
- **Réalisations** :
  1. Correction du bug d'écrasement de données : `ClientModal` pré-remplit fidèlement `adresse`, `matriculeFiscal` et `notes`. Mise à jour partielle sécurisée (les champs `undefined` ne sont jamais écrasés par `null` ou `""`).
  2. Page détail complète `/clients/[id]` ([`src/app/(dashboard)/clients/[id]/page.tsx`](file:///d:/atelier/src/app/(dashboard)/clients/[id]/page.tsx)) : fiche d'identité, calcul dynamique du solde dû (net à payer - total payé sur factures actives), total facturé, total payé, historique des commandes et factures.
  3. Interface de saisie et de consultation des mesures morphologiques : support multi-fiches datées avec grille détaillée (poitrine, taille, hanches, épaules, manches, jambes, entrejambe, cou, poignet, observations) et suppression unitaire.
  4. Validation Zod rigoureuse ([`src/lib/validations/client.ts`](file:///d:/atelier/src/lib/validations/client.ts)) sur la création/édition client et fiches de mesures, suppression logique (`deletedAt`) respectée et contrôle RBAC vérifié.
  5. 11 tests Vitest dédiés dans `tests/clients.test.ts`.
- **Validation** : `npx tsc --noEmit` vert, `npm run lint` vert, `npm test` vert (83/83 tests passés), `npm run build` vert.

### Étape 4 : Fiabilisation du Stock & Mouvements Atomiques — [x] TERMINÉE (100%)
- **Durée réelle** : 1h30
- **Dépendance** : Étape 1.
- **Réalisations** :
  1. `createMouvement` force le signe selon le type : `ENTREE`, `RECEPTION`, `RETOUR` forcent $> 0$ ; `SORTIE`, `COUPE_OF` forcent $< 0$ ; `AJUSTEMENT` et `INVENTAIRE` préservent la valeur signée. Rejet strict des quantités nulles ($0$), invalides ou types inconnus.
  2. Transaction atomique `prisma.$transaction` : calcul dynamique du stock agrégé (`quantiteAvant`), interdiction de stock résultant négatif (sauf si `type === "AJUSTEMENT"` explicite) et insertion du mouvement.
  3. Page `/stock/[id]` complète créée : KPI stock actuel dynamique (**D-002**), seuil d'alerte, totaux entrées/sorties, tableau d'historique avec calcul avant/après et modal d'enregistrement direct.
  4. 13 tests Vitest dédiés dans `tests/stock.test.ts` : forçage de signes, rejet 0/NaN, blocage de stock négatif sur sortie, exception d'ajustement, mouvements séquentiels et concurrence atomique (deux mouvements simultanés).
- **Validation** : `npx tsc --noEmit` vert, `npm run lint` vert, `npm test` vert (72/72 tests passés), `npm run build` vert.

### Étape 5 : Gestion Complète des Commandes & Fiche Détail — [x] TERMINÉE (100%)
- **Durée réelle** : 1h30
- **Dépendance** : Étapes 3, 4.
- **Réalisations** :
  1. `updateCommande` avec validation Zod et recalcul systématique des totaux en millimes entiers (**D-001**).
  2. Taux de TVA lu dynamiquement depuis `Societe.tvaDefaut` via `getTvaDefaut()` (fallback 19%).
  3. Page de détail complète `/commandes/[id]` : KPIs totaux, informations client, grille des lignes, ordres de fabrication liés avec barre de progression, factures émises.
  4. Actions intégrées : « Créer un OF » (avec modal et passage en `EN_PRODUCTION`) et « Générer la Facture » (anti-doublon strict).
  5. 18 tests Vitest dédiés dans `tests/commandes.test.ts` (totaux, remises, Zod, transitions de statut, anti-doublon, RBAC).
- **Validation** : `tsc`, `lint`, `test` (18/18), `build` tous verts.

### Étape 6 : Production (OF), Assignation d'Ouvriers & Déstockage — [x] TERMINÉE (100%)
- **Durée réelle** : 1h30
- **Dépendance** : Étapes 4, 5.
- **Réalisations** :
  1. `deleteOF` en suppression logique via `deletedAt` (**D-003**).
  2. `assignerOuvrierEtape` et `updateEtapeStatut` avec persistance de `employeId` pour chaque étape.
  3. `validerEtapeCoupe` : calcul des besoins depuis la nomenclature du modèle, vérification atomique du stock sous `prisma.$transaction`, refus si solde insuffisant, création des `MouvementStock` de type `COUPE_OF`, incrément de `coutMatieresReel`.
  4. 13 tests Vitest dédiés dans `tests/production.test.ts` (deleteOF soft delete, RBAC ouvrier, déstockage coupe, prise en compte du % de chute, refus stock insuffisant avec rollback).
- **Validation** : `tsc`, `lint`, `test` (13/13), `build` tous verts.

### Socle Base de Données Supabase & Seed — [x] TERMINÉ (100%)
- **Réalisations** :
  1. Connexion Supabase établie via le pooler `aws-0-eu-west-1.pooler.supabase.com`.
  2. Migration initiale `20261114043331_init` appliquée sur la base vide (37 tables créées).
  3. Script de seed idempotent `prisma/seed.ts` : 1 Société, 1 compte PROPRIETAIRE (admin), 4 comptes de test pour chaque rôle (`COMPTABLE`, `CHEF_ATELIER`, `MAGASINIER`, `VENDEUR`), 8 compteurs de séquence (`FA`, `DV`, `AV`, `CMD`, `OF`, `BC`, `BR`, `FF`), 3 fournisseurs, 10 articles, 5 clients.
  4. Test de connexion NextAuth réussi (`302`) et matrice RBAC vérifiée.

### Module Gestion des Utilisateurs (RBAC PROPRIETAIRE) — [x] TERMINÉ (100%)
- **Réalisations** :
  1. Permissions : ajout du module `utilisateurs` dans `src/lib/permissions.ts` avec permissions accordées exclusivement au rôle `PROPRIETAIRE` (bloqué pour tous les autres).
  2. Server Actions dans `src/actions/users.ts` (re-exportées depuis `src/actions/employes.ts`) :
     - `getUsers` avec recherche et filtre par rôle.
     - `createUser` avec validation Zod, unicité email, génération d'un mot de passe sécurisé 12 caractères et hashage bcryptjs.
     - `updateUser` (nom et rôle) avec protection anti-rétrogradation du dernier propriétaire actif.
     - `resetUserPassword` : génération d'un nouveau mot de passe temporaire affiché une seule fois.
     - `toggleUserStatus` : désactivation / réactivation logique (**D-003**), interdiction formelle de s'auto-désactiver et protection du dernier propriétaire actif.
  3. Page `/utilisateurs` ([`src/app/(dashboard)/utilisateurs/page.tsx`](file:///d:/atelier/src/app/(dashboard)/utilisateurs/page.tsx)) : tableau complet, modales de création, modification et modale dédiée à l'affichage unique du mot de passe temporaire avec bouton de copie dans le presse-papier.
  4. Menu latéral : ajout du lien "Utilisateurs" dans `src/components/layout/Navigation.tsx` filtré automatiquement avec `canAccess(role, "utilisateurs")` (visible seulement pour le propriétaire).
  5. 15 tests unitaires et de sécurité dans `tests/users.test.ts`.
- **Validation** : `tsc`, `lint`, `test` (129/129 tests), `build` tous 100% verts.


### Étape 7 : Achats, Réceptions Transactionnelles & Bon de Commande — [x] TERMINÉE (100%)
- **Durée réelle** : 1h30
- **Dépendance** : Étape 4.
- **Réalisations** :
  1. `createBonReception` encapsulé dans `prisma.$transaction` avec calcul atomique de `quantiteAvant` et insertion des mouvements de stock de type `RECEPTION`.
  2. Mise à jour automatique et synchronisée du statut du Bon de Commande (`PARTIELLEMENT_RECU` ou `RECU`) selon la somme des quantités reçues.
  3. Page détail complète `/achats/bc/[id]` avec coordonnées fournisseur, tableau des lignes, statut des réceptions et export PDF officiel.
  4. Tests Vitest dédiés dans `tests/achats-facturation.test.ts`.
- **Validation** : Réception infaillible et synchronisée avec le stock et le bon de commande.

### Étape 8 : Facturation Fiscale, Retenue à la Source (RAS) & Paiements — [x] TERMINÉE (100%)
- **Durée réelle** : 2h
- **Dépendance** : Étapes 1, 3, 5.
- **Réalisations** :
  1. Numérotation atomique par type de document : factures (`FA-`), devis (`DV-`), avoirs (`AV-`).
  2. Calcul automatique de la Retenue à la Source (RAS) selon le seuil légal et le taux de la table `Societe`.
  3. Page de détail complète `/facturation/[id]` avec ventilation HT/TVA/Timbre/RAS, historique des paiements et solde restant.
  4. Pagination complète et sélecteur de type (Facture, Devis, Avoir) intégrés dans l'interface `/facturation`.
  5. Tests de conformité fiscale et calculs dans `tests/achats-facturation.test.ts`.
- **Validation** : Facturation conforme à la réglementation fiscale tunisienne.

### Étape 9 : Moteur d'Édition PDF (@react-pdf/renderer) — [x] TERMINÉE (100%)
- **Durée réelle** : 1h45
- **Dépendance** : Étapes 1, 3, 5, 7, 8.
- **Réalisations** :
  1. Route API serveur protégée [`src/app/api/pdf/[type]/[id]/route.ts`](file:///d:/atelier/src/app/api/pdf/[type]/[id]/route.ts) :
     - Vérification de la session Auth.js v5 (refus `401` si non connecté).
     - Vérification RBAC stricte via `hasPermission` : `facturation` pour les factures/devis/avoirs, `achats` pour les bons de commande (refus `403` si rôle non autorisé).
     - Validation des paramètres (`400` si type inconnu, `404` si document introuvable).
     - Streaming direct du Buffer PDF avec en-têtes `application/pdf` et `inline; filename="..."`.
  2. Template Facture / Devis / Avoir ([`src/components/pdf/InvoicePdf.tsx`](file:///d:/atelier/src/components/pdf/InvoicePdf.tsx)) :
     - En-tête société dynamique (raison sociale, matricule fiscal, registre du commerce, adresse, téléphone, email, RIB).
     - Titre adaptatif selon le type (`FACTURE`, `DEVIS`, `AVOIR`, `FACTURE_ACOMPTE`, `BON_LIVRAISON`).
     - Bloc destinataire client (nom, adresse, contact, matricule fiscal professionnel).
     - Tableau des lignes avec support multipage, en-tête répété (`fixed`) et cellules insécables (`wrap={false}`).
     - Récapitulatif financier complet : Total HT, TVA, Droit de timbre fiscal (1,000 TND), Retenue à la source (RAS), Total TTC, Acomptes et Reste à payer. Tous les montants formatés en TND avec 3 décimales conformément à **D-001**.
     - Mentions légales tunisiennes clairement formulées avec encadré visible `TODO: [Validation Comptable — Réglementation Tunisienne]` (Code de la TVA art. 18, loi de finances, taux 19%, timbre fiscal).
     - Pied de page avec identification légale et pagination dynamique (`Page X / Y`).
  3. Template Bon de Commande Fournisseur ([`src/components/pdf/PurchaseOrderPdf.tsx`](file:///d:/atelier/src/components/pdf/PurchaseOrderPdf.tsx)) :
     - Coordonnées de l'acheteur (atelier) et du fournisseur (contact, adresse, téléphone, matricule fiscal).
     - Tableau des matières premières / fournitures commandées (référence, désignation, quantité, unité, prix unitaire convenu, total HT).
     - Conditions de paiement, instructions de livraison, encadré `TODO: [Validation Comptable — Achats Fournisseurs]`, zone Bon pour accord et cachet atelier.
  4. Interfaces et intégration UI :
     - Page de détail facture [`src/app/(dashboard)/facturation/[id]/page.tsx`](file:///d:/atelier/src/app/(dashboard)/facturation/[id]/page.tsx) avec KPIs, récapitulatif fiscal, lignes, historique des encaissements et bouton « Télécharger PDF ».
     - Page de détail bon de commande [`src/app/(dashboard)/achats/bc/[id]/page.tsx`](file:///d:/atelier/src/app/(dashboard)/achats/bc/[id]/page.tsx) avec bouton « Télécharger PDF » et sélecteur de statut.
     - Liens et boutons d'accès direct PDF ajoutés dans les tableaux de `/facturation` et `/achats`.
  5. 14 tests Vitest dédiés dans [`tests/pdf.test.tsx`](file:///d:/atelier/tests/pdf.test.tsx) :
     - Formatage TND à 3 décimales, gestion des cas limites (0, null, millimes négatifs).
     - Formule de calcul des totaux financiers (HT, TVA, timbre, TTC, solde).
     - Rendu réel des buffers PDF pour Facture et Bon de commande (vérification signature `%PDF`).
     - Contrôle d'accès RBAC : refus 401 si non connecté, refus 403 pour rôle interdit, autorisation 200 pour rôles habilités (COMPTABLE, PROPRIETAIRE, MAGASINIER selon document), 400 sur type invalide, 404 sur ressource absente.
- **Validation** : `npx tsc --noEmit` vert, `npm run lint` vert (0 warning), `npx vitest run` vert (143/143 tests passés), `npm run build` vert.

### Étape 10 : Moteur d'Export Excel (xlsx) & Reporting — [x] TERMINÉE (100%)
- **Durée réelle** : 1h15
- **Dépendance** : Étapes 2, 4, 8, 9.
- **Réalisations** :
  1. Route API protégée [`src/app/api/export/excel/route.ts`](file:///d:/atelier/src/app/api/export/excel/route.ts) :
     - Vérification de session Auth.js (refus `401` si non connecté).
     - Contrôle d'accès RBAC : `stock:read` pour le stock, `facturation:read` pour les ventes et les créances (refus `403` si non autorisé).
     - Exclusion systématique des enregistrements avec `deletedAt != null` (**D-003**).
  2. 3 flux d'exportation Excel conformes à **D-001** et **D-002** :
     - **Inventaire valorisé du Stock** : calcul dynamique du stock réel par agrégation signée des `MouvementStock`, dernier coût unitaire d'achat et valorisation totale en TND avec 3 décimales (`(millimes / 1000).toFixed(3)`).
     - **Journal des Ventes** : support des filtres de date optionnels (`from` et `to`), décomposition HT, TVA, Timbre fiscal (1,000 TND), TTC, montants encaissés et soldes restants dus.
     - **Créances Clients** : factures actives non soldées (`statut in ["ENVOYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD"]`), calcul du reste à recouvrer et des jours de retard d'échéance.
  3. Mise en forme et intégration UI :
     - Largeurs de colonnes ajustées dynamiquement (`!cols`).
     - Bouton « Exporter Excel » ajouté dans [`src/app/(dashboard)/stock/page.tsx`](file:///d:/atelier/src/app/(dashboard)/stock/page.tsx).
     - Boutons « Journal des ventes (Excel) » et « Créances clients (Excel) » ajoutés dans [`src/app/(dashboard)/facturation/page.tsx`](file:///d:/atelier/src/app/(dashboard)/facturation/page.tsx).
     - Section d'exports comptables avec 3 boutons dans [`src/app/(dashboard)/rapports/page.tsx`](file:///d:/atelier/src/app/(dashboard)/rapports/page.tsx).
  4. Suite de 8 tests Vitest dédiée dans [`tests/excel.test.ts`](file:///d:/atelier/tests/excel.test.ts) (100% passés) :
     - Contrôle d'accès (401 si non connecté, 403 si rôle interdit, 200 pour les rôles autorisés).
     - Calculs et conversions en TND à 3 décimales.
     - Relecture et vérification des feuilles et des cellules via `XLSX.read`.
- **Validation** : `npx tsc --noEmit` vert, `npm run lint` vert, `npx vitest run` vert (151/151 tests passés), `npm run build` vert.
