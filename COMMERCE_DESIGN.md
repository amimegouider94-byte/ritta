# Architecture & Spécifications du Module « Commerce » — Mon Atelier

> **Document de conception technique et fonctionnel validé**  
> **Dernière mise à jour** : 14 novembre 2026  
> **Activité** : Atelier de confection textile fabriquant ses collections de vêtements et les commercialisant en boutique physique et en vente en ligne multicanale (Instagram, Facebook, Site Web, WhatsApp).  
> **Règles d'or d'architecture** : Respect strict de `DECISIONS.md` (**D-001** à **D-007**).  
> **Statut** : En attente d'accord utilisateur avant codage.

---

## Sommaire
1. [Synthèse des Décisions Métier Validées](#1-synthèse-des-décisions-métier-validées)
2. [Gestion des 3 Cas Spéciaux Clés](#2-gestion-des-3-cas-spéciaux-clés)
3. [Cycle de Vie & Réconciliation COD (Paiement à la Livraison)](#3-cycle-de-vie--réconciliation-cod-contre-remboursement)
4. [Modèles de Données Prisma Détaillés](#4-modèles-de-données-prisma-détaillés)
5. [Mécanique du Coût de Revient & Rentabilité](#5-mécanique-du-coût-de-revient--rentabilité)
6. [Passerelle Production (OF) → Stock Produits Finis](#6-passerelle-production-of--stock-produits-finis)
7. [Écrans, Expérience Utilisateur & Sécurité RBAC](#7-écrans-expérience-utilisateur--sécurité-rbac)
8. [Plan d'Implémentation Final en Sprints (1 à 2h)](#8-plan-dimplémentation-final-en-sprints-1-à-2h)

---

## 1. Synthèse des Décisions Métier Validées

À la suite de vos retours, voici les choix directeurs entérinés :

| Axe | Choix validé | Traduction technique |
| :--- | :--- | :--- |
| **Main-d'œuvre** | **Montant fixe de façon par modèle** défini sur la fiche produit fini. | Champ `coutMoFixeMillimes` sur `ProduitFini`. Structure prête pour accueillir plus tard le cumul des pointages réels par étape d'OF. |
| **Transporteurs** | Prestataires tunisiens (Aramex, Yalidine, First Delivery, Coursier privé, Livraison propre). | Champs `transporteur`, `numeroSuiviColis`, et `statutLivraison` (`A_EXPEDIER`, `EXPEDIE`, `EN_COURS`, `LIVRE`, `RETOURNÉ_NON_LIVRE`). |
| **Paiement COD** | **Contre-remboursement géré avec bordereau de reversement.** | Suivi du statut de reversement (`A_ENCAISSER_TRANSPORTEUR` $\rightarrow$ `REVERSE`), déduction des frais de transport retenus à la source par le livreur, et rapprochement bancaire. |
| **Tailles** | **Double nomenclature supportée** selon le type de vêtement : Lettres (`XS, S, M, L, XL, XXL, Unique`) et Chiffres (`36, 38, 40, 42, 44, 46, 48`). | Grille de déclinaison dynamique sur chaque modèle avec code SKU unique par variante. |
| **Emplacements** | **Stock principal atelier avec architecture multi-dépôts**. | Champ `depot` (`ATELIER`, `BOUTIQUE`, `RESERVE_WEB`) pour éviter toute refonte si vous scindez les stocks plus tard. |

---

## 2. Gestion des 3 Cas Spéciaux Clés

### 2.1. Cas A : Colis refusé ou non livré (NPAI / Faux contact)
- **Scénario** : Une commande Instagram est expédiée. La cliente ne répond pas au livreur ou refuse le colis à la porte. Le colis retourne à l'atelier après quelques jours.
- **Impact Stock** : Dès réception du colis retourné à l'atelier, la pièce est inspectée puis **réintégrée en stock disponible** (`RETOUR_CLIENT` dans `MouvementStockProduit`, quantité positive $+1$).
- **Impact Financier (Perte sèche)** :
  - Aucun encaissement client ($0$ TND perçu).
  - Le transporteur facture tout de même la course aller et la course retour (ou un forfait de retour, ex: 8,000 TND).
  - Cette dépense est imputée à la vente en perte nette :  
    $$\text{Bénéfice de la vente} = 0 - \text{Frais de transport perdus} = -8\,000\text{ millimes}$$
  - Le tableau de bord affiche un indicateur clé : **« Coût des colis refusés du mois »**.

### 2.2. Cas B : Échange de taille (ex: taille 38 échangée contre taille 40)
- **Scénario** : La cliente a reçu la taille 38, la trouve trop ajustée, et demande un échange contre le 40 du même modèle (ou un autre modèle équivalent).
- **Mouvements de stock croisés sous transaction atomique ($transaction)** :
  1. Retour de la taille 38 en stock : `+1` sur variante 38 (`RETOUR_CLIENT`).
  2. Sortie de la taille 40 du stock : `-1` sur variante 40 (`VENTE`).
- **Aspect financier** :
  - Si même prix : le total produit est neutre.
  - Gestion des frais de réexpédition : case à cocher « Frais de renvoi pris en charge par l'atelier » ou « Frais facturés à la cliente à la livraison ».

### 2.3. Cas C : Vente sans client formel (Vente Instagram / Comptoir express)
- **Scénario** : Sur Instagram, une cliente commande en message privé en donnant seulement son pseudo (ex: `@mariem_couture`), son numéro de téléphone et son adresse à Sousse. Elle n'a pas de compte client formel avec matricule fiscal.
- **Conception** :
  - Le champ `clientId` sur la vente est **optionnel (`String?`)**.
  - La table `Vente` dispose de champs directs de contact express : `nomContactDirect`, `handleSocial` (`@mariem_couture`), `telephoneContact`, `adresseLivraison`, `villeLivraison`.
  - Si plus tard cette cliente devient fidèle ou demande une facture légale, un bouton permet de **transformer le contact express en fiche Client complète** en un clic sans rupture d'historique.

---

## 3. Cycle de Vie & Réconciliation COD (Contre-Remboursement)

En Tunisie, 85% à 95% des ventes sur les réseaux sociaux se font en paiement à la livraison (Cash on Delivery). Le transporteur livre le vêtement, encaisse l'argent en liquide, puis effectue un virement groupé à l'atelier une fois par semaine ou par quinzaine, en retenant ses propres frais de livraison.

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (Instagram/Web)
    participant Atelier as Mon Atelier
    participant Livreur as Société de Livraison (ex: Aramex)
    participant Banque as Compte Bancaire Atelier

    Cliente->>Atelier: Commande une robe (180 TND + 8 TND livraison)
    Atelier->>Livreur: Expédie le colis (CRBT à encaisser : 188 TND)
    Note over Atelier: Statut COD : A_ENCAISSER_TRANSPORTEUR
    Livreur->>Cliente: Remet le colis & encaisse 188 TND en espèces
    Note over Livreur: Statut colis : LIVRE
    Livreur-->>Atelier: Envoie le Bordereau de Reversement Hebdomadaire
    Note over Livreur: Total collecté : 188 TND<br/>Moins frais livreur : -9.5 TND<br/>Net viré : 178.5 TND
    Livreur->>Banque: Virement bancaire de 178.5 TND
    Atelier->>Atelier: Valide le bordereau dans le module Commerce
    Note over Atelier: Statut COD : REVERSE_ENCAISSE ✅
```

### Statuts du cycle COD :
1. `NON_APPLICABLE` : Vente payée d'avance (comptoir espèces, virement immédiat, carte bancaire en ligne).
2. `A_ENCAISSER_TRANSPORTEUR` : Colis expédié ou livré, le transporteur détient l'argent et ne l'a pas encore reversé.
3. `REVERSE_ENCAISSE` : Le virement est arrivé sur le compte bancaire de l'atelier, le bordereau du transporteur est rapproché.
4. `PERDU_COLIS_REFUSE` : Le client a refusé le colis, l'argent n'est jamais perçu et les frais de livraison restent dus au transporteur.

---

## 4. Modèles de Données Prisma Détaillés

Voici la structure complète prête pour intégration dans `prisma/schema.prisma` :

```prisma
// ─────────────────────────────────────────────
// MODULE COMMERCE & VENTE MULTICANALE
// ─────────────────────────────────────────────

enum CanalVente {
  BOUTIQUE_ATELIER   // Vente directe au showroom / atelier
  INSTAGRAM          // Commande en DM / Story
  FACEBOOK           // Messenger / Catalogue Facebook
  SITE_WEB           // Boutique e-commerce
  WHATSAPP           // Vente par échange WhatsApp
  DEPOT_VENTE        // Dépôt chez un revendeur partenaire
  AUTRE
}

enum StatutVente {
  ENREGISTREE        // Vente saisie
  EN_PREPARATION     // Emballage / repassage final
  EXPEDIEE           // Remise au transporteur
  LIVREE             // Livrée au client
  ANNULEE            // Annulée avant expédition
}

enum StatutLivraison {
  NON_LIVRABLE       // Retrait sur place / Vente comptoir
  A_EXPEDIER         // Prêt à l'atelier
  EXPEDIE            // En transit chez le livreur
  EN_COURS           // En cours de livraison finale
  LIVRE              // Remis avec succès
  RETOURNÉ_REFUSE    // Refusé par le client ou non joignable (NPAI)
}

enum StatutCodReversement {
  NON_APPLICABLE               // Paiement direct boutique ou virement d'avance
  A_ENCAISSER_TRANSPORTEUR     // Livré ou en cours, argent chez le transporteur
  REVERSE_ENCAISSE             // Virement bancaire reçu du transporteur
  PERDU_COLIS_REFUSE           // Colis retourné : argent non perçu, frais transport perdus
}

enum TypeRetourCommerce {
  ECHANGE_TAILLE               // Échange pour taille différente
  COLIS_REFUSE_NPAI            // Colis non livré / refusé
  RETOUCHE_COUTURE             // Ajustement demandé par la cliente
  REMBOURSEMENT_DEFAUT         // Défaut de tissu/confection
  CHANGEMENT_AVIS              // Rétractation standard
}

enum DestinationPieceRetour {
  REMIS_EN_STOCK               // Vêtement parfait, remis en vente
  RETOUCHE_ATELIER             // Réparation nécessaire avant revente
  DEFFECTUEUX_PERTE            // Perte sèche
}

enum TypeMouvementProduit {
  ENTREE_PRODUCTION            // Entrée suite à fin d'OF de collection (+)
  VENTE                        // Sortie pour commande (-)
  RETOUR_CLIENT                // Réintégration en stock suite à retour (+)
  ECHANGE_SORTIE               // Sortie de la nouvelle taille échangée (-)
  AJUSTEMENT_INVENTAIRE        // Ajustement physique (+/-)
  REBUT_DEGRADATION            // Sortie pour dégradation (-)
}

enum DepotStock {
  ATELIER                      // Emplacement par défaut : stock central atelier
  BOUTIQUE                     // Stock exposé en showroom
  RESERVE_WEB                  // Stock réservé aux commandes en ligne
}

// 1. Modèle Produit Fini (Fiche Vêtement de collection)
model ProduitFini {
  id                  String             @id @default(cuid())
  reference           String             @unique // ex: PF-ROBE-JASMINE
  nom                 String             // "Robe Jasmine en Soie"
  collection          String?            // "Printemps 2026", "Capsule Aïd"
  description         String?
  modeleId            String?            // Lien optionnel vers la fiche technique Modele
  
  // Prix & Coûts standards (D-001 : millimes entiers)
  prixVenteTtc        Int                // Prix de vente catalogue (ex: 180 000 = 180,000 TND)
  coutMatiereEstime   Int                @default(0) // Estimation tissu + fournitures
  coutMoFixeMillimes  Int                @default(0) // Barème façon fixé pour ce modèle (ex: 22 000)
  fraisAccessoires    Int                @default(0) // Étiquettes, emballage (ex: 3 000)
  coutRevientEstime   Int                @default(0) // Total estimé (Matières + MO + Accessoires)

  // Grille de tailles utilisée par ce modèle
  typeGrilleTailles   String             @default("LETTRES") // "LETTRES" (XS-XL) ou "CHIFFRES" (36-46)
  photoPrincipale     String?
  actif               Boolean            @default(true)
  createdAt           DateTime           @default(now())
  updatedAt           DateTime           @updatedAt
  deletedAt           DateTime?          // D-003

  modele              Modele?            @relation(fields: [modeleId], references: [id])
  variantes           VarianteProduit[]
}

// 2. Variante (Taille x Couleur x Emplacement)
model VarianteProduit {
  id                  String                  @id @default(cuid())
  produitFiniId       String
  sku                 String                  @unique // ex: JASMINE-CREPE-NOIR-38
  taille              String                  // "38", "40", "M", "L", etc.
  couleur             String                  // "Noir", "Vert Émeraude", "Blanc Cassé"
  codeBarre           String?                 @unique
  depot               DepotStock              @default(ATELIER)
  seuilAlerte         Int                     @default(2) // Alerte réassort atelier
  createdAt           DateTime                @default(now())
  updatedAt           DateTime                @updatedAt
  deletedAt           DateTime?

  produitFini         ProduitFini             @relation(fields: [produitFiniId], references: [id], onDelete: Cascade)
  mouvements          MouvementStockProduit[]
  lignesVente         LigneVente[]
  lignesRetour        LigneRetour[]
}

// 3. Mouvements de stock Produits Finis (D-002 : Stock dynamique)
model MouvementStockProduit {
  id                  String               @id @default(cuid())
  varianteId          String
  type                TypeMouvementProduit
  quantite            Int                  // Positif = entrée, Négatif = sortie
  quantiteAvant       Int                  // Stock calculé avant le mouvement
  coutUnitaireRevient Int                  @default(0) // Valeur du coût de revient au moment du mouvement
  referenceDoc        String?              // N° Vente (VTE-...), N° OF (OF-...), N° Retour (RET-...)
  motif               String?
  userId              String?
  createdAt           DateTime             @default(now())

  variante            VarianteProduit      @relation(fields: [varianteId], references: [id], onDelete: Cascade)
  user                User?                @relation(fields: [userId], references: [id])

  @@index([varianteId, createdAt])
}

// 4. Vente multicanale
model Vente {
  id                   String               @id @default(cuid())
  numero               String               @unique // D-004 : VTE-2026-0001
  canal                CanalVente           @default(BOUTIQUE_ATELIER)
  statut               StatutVente          @default(ENREGISTREE)
  dateVente            DateTime             @default(now())
  
  // Client : optionnel (soit client en base, soit contact direct)
  clientId             String?
  nomContactDirect     String?              // ex: "Sarah Ben Salem"
  handleSocial         String?              // ex: "@sarah_couture" ou "Facebook: Sarah BS"
  telephoneContact     String?              // ex: "20 123 456"

  // Données financières (D-001 : en millimes)
  totalArticlesBrut    Int                  // Total articles au prix catalogue
  remiseMillimes       Int                  @default(0)
  totalArticlesNet     Int                  // Total articles après remise
  fraisLivraisonClient Int                  @default(0) // Frais de livraison payés par la cliente
  montantTotalClient   Int                  // TotalArticlesNet + FraisLivraisonClient
  
  // Données de Coût & Marge
  coutRevientArticles  Int                  @default(0) // Coût matières + MO fixe des pièces vendues
  coutLivraisonReel    Int                  @default(0) // Frais facturés par la société de transport
  commissionPlateforme Int                  @default(0) // Frais passerelle / TPE / commission COD
  beneficeNetReel      Int                  @default(0) // MontantTotalClient - CoutRevient - CoutLivraison - Commission

  // Données Transport & Livraison
  transporteur         String?              // "Aramex", "Yalidine", "First Delivery", "Coursier privé"
  numeroSuiviColis     String?              // Tracking number transporteur
  statutLivraison      StatutLivraison      @default(NON_LIVRABLE)
  dateExpedition       DateTime?
  dateLivraisonReelle  DateTime?
  adresseLivraison     String?
  villeLivraison       String?              // "Tunis", "Ariana", "Sousse", "Sfax", "Nabeul", etc.

  // Réconciliation Paiement à la Livraison (COD)
  statutCod            StatutCodReversement @default(NON_APPLICABLE)
  dateReversementCod   DateTime?            // Date du virement reçu du transporteur
  referenceBordereauCod String?             // Numéro de bordereau Aramex / Yalidine
  montantNetReverseCod Int                  @default(0) // Montant viré par le transporteur sur le compte

  notes                String?
  userId               String               // Vendeur ou utilisateur ayant saisi
  createdAt            DateTime             @default(now())
  updatedAt            DateTime             @updatedAt
  deletedAt            DateTime?            // D-003

  client               Client?              @relation(fields: [clientId], references: [id])
  user                 User                 @relation(fields: [userId], references: [id])
  lignes               LigneVente[]
  retours              RetourCommerce[]
}

// 5. Ligne de Vente
model LigneVente {
  id                  String          @id @default(cuid())
  venteId             String
  varianteId          String
  quantite            Int
  prixUnitaireVente   Int             // millimes
  coutUnitaireRevient Int             // Coût de revient unitaire (matières + MO)
  remiseLignePct      Float           @default(0)
  totalLigneNet       Int             // quantite * prixUnitaire * (1 - remise)
  margeLigne          Int             // totalLigneNet - (quantite * coutUnitaireRevient)

  vente               Vente           @relation(fields: [venteId], references: [id], onDelete: Cascade)
  variante            VarianteProduit @relation(fields: [varianteId], references: [id])
}

// 6. Retours & Échanges
model RetourCommerce {
  id                   String              @id @default(cuid())
  numero               String              @unique // D-004 : RET-2026-0001
  venteId              String
  typeRetour           TypeRetourCommerce  @default(ECHANGE_TAILLE)
  dateRetour           DateTime            @default(now())
  motifDetaille        String?             // "Cliente préfère la taille au-dessus", "Défaut ourlet"
  montantRembourse     Int                 @default(0) // millimes
  fraisRetourPerdus    Int                 @default(0) // Frais transport retour payés par l'atelier
  
  // Dans le cas d'un échange : nouvelle variante remise
  varianteEchangeId    String?

  notes                String?
  userId               String
  createdAt            DateTime            @default(now())
  updatedAt            DateTime            @updatedAt
  deletedAt            DateTime?

  vente                Vente               @relation(fields: [venteId], references: [id])
  user                 User                @relation(fields: [userId], references: [id])
  lignes               LigneRetour[]
}

model LigneRetour {
  id                   String                 @id @default(cuid())
  retourId             String
  varianteId           String
  quantite             Int
  destination          DestinationPieceRetour @default(REMIS_EN_STOCK)
  observation          String?

  retour               RetourCommerce         @relation(fields: [retourId], references: [id], onDelete: Cascade)
  variante             VarianteProduit        @relation(fields: [varianteId], references: [id])
}
```

---

## 5. Mécanique du Coût de Revient & Rentabilité

### 5.1. Calcul du Coût de Revient Unitaire
Pour chaque vêtement confectionné :
$$\text{Coût de Revient} = \text{Matières Réelles de l'OF} + \text{Façon Main-d'œuvre Fixe} + \text{Accessoires / Emballage}$$

- **Matières réelles** : issue de l'OF (`coutMatieresReel / quantiteProduite`).
- **Façon Main-d'œuvre** : lue depuis `ProduitFini.coutMoFixeMillimes`.
  > *Évolution future* : le schéma préserve l'association avec `EtapeProduction.employeId` et les heures réelles pour basculer vers un coût horaire pointé sans changer la structure.
- **Accessoires** : étiquettes de marque, sac d'emballage, griffe taille.

### 5.2. Formule Mathématique du Bénéfice Net par Vente

$$\begin{aligned}
\text{Bénéfice Net} = &\;\text{Total Vente Encaissé} \\
&- \text{Coût de Revient des Pièces Vendues} \\
&- \text{Coût Réel Facturé par le Transporteur} \\
&- \text{Commissions / Frais COD Déduits} \\
&- \text{Frais de Retour Éventuels}
\end{aligned}$$

---

## 6. Passerelle Production (OF) → Stock Produits Finis

Lorsqu'un Ordre de Fabrication est lancé pour créer une série de vêtements de collection :
1. **Lancement OF** : Sélection du modèle (ex: Robe Jasmine, 20 pièces en taille 38 Noir).
2. **Coupe** : Déstockage atomique des tissus et mercerie (`MouvementStock` matière première).
3. **Clôture de l'OF** :
   - Quand la dernière étape (`EMBALLAGE` ou `CONTROLE`) est validée, l'action serveur exécute une transaction :
   - Recherche de la `VarianteProduit` correspondante (SKU `JASMINE-NOIR-38`).
   - Insertion dans `MouvementStockProduit` :
     - `type = "ENTREE_PRODUCTION"`
     - `quantite = +20`
     - `coutUnitaireRevient = (coutMatieresReel / 20) + coutMoFixeMillimes + fraisAccessoires`
     - `referenceDoc = OF.numero`
   - Le stock de la taille 38 augmente instantanément de 20 pièces, prêtes à être vendues sur Instagram ou en boutique.

---

## 7. Écrans, Expérience Utilisateur & Sécurité RBAC

### 7.1. Plan des Écrans

1. **`/commerce` — Tableau de Bord Rentabilité & Canaux** :
   - KPIs en direct : CA du mois, Marge brute (%), Bénéfice net (TND), Pièces vendues, Taux de retours (%), Montant COD à récupérer chez les transporteurs.
   - Graphique de répartition du CA et de la marge par canal (Instagram vs Boutique vs Facebook vs Web).
   - Alertes : Stocks critiques sur tailles populaires, colis en souffrance chez les transporteurs.
2. **`/commerce/catalogue` — Produits Finis & Stocks par Taille/Couleur** :
   - Catalogue avec vignettes photos, prix de vente, coût de revient estimé, marge théorique.
   - Matrice des tailles en stock disponible (ex: Vert Émeraude : 36: 2 | 38: 5 | 40: 0 [Alerte] | 42: 3).
   - Bouton « Lancer réassort en atelier » qui pré-remplit un OF de fabrication.
3. **`/commerce/ventes/nouvelle` — Point de Vente & Saisie Express Réseaux Sociaux** :
   - Commutateur de canal en 1 clic (Instagram / Facebook / Boutique / WhatsApp).
   - Champ contact express (Nom + @Instagram + Téléphone + Ville).
   - Recherche ultra-rapide des variantes par nom ou SKU avec affichage direct du stock disponible.
   - Choix du mode d'expédition (Boutique, Aramex, Yalidine, Coursier) et calcul du total avec frais de port.
4. **`/commerce/ventes/[id]` — Fiche Vente & Suivi Livraison / COD** :
   - Statut du colis avec lien direct vers le tracking du transporteur.
   - Statut COD (Bouton « Marquer comme reversé par le transporteur » avec saisie du net viré).
   - Bouton « Déclarer un retour / Échange de taille » ou « Colis refusé ».
5. **`/commerce/retours` — Gestion des Retours & Colis Refusés** :
   - Vue dédiée au traitement des retours avec réintégration stock en 1 clic ou mise au rebut.

### 7.2. Matrice de Confidentialité & Permissions (RBAC)

| Rôle | Saisie Ventes & Caisse | Voir Stock Produits Finis | **Voir Coût de Revient & Bénéfices** | Traiter Retours / Échanges | Réconcilier les Virements COD |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **PROPRIETAIRE** | ✅ Oui | ✅ Oui | ✅ **Visible (Total)** | ✅ Oui | ✅ Oui |
| **COMPTABLE** | ✅ Oui | ✅ Oui | ✅ **Visible (Total)** | ✅ Oui | ✅ Oui |
| **VENDEUR** | ✅ **Oui** | ✅ Oui | ❌ **MASQUÉ STRICTEMENT** | ✅ Oui (Saisie) | ❌ Non |
| **CHEF_ATELIER** | ❌ Non | ✅ Oui | ❌ Masqué | ❌ Non | ❌ Non |
| **MAGASINIER** | ❌ Non | ✅ Oui | ❌ Masqué | ✅ Oui (Réception) | ❌ Non |

> [!CAUTION]
> **Protection du secret d'affaires** : Pour les vendeurs en boutique et community managers, les colonnes « Coût de revient », « Marge unitaire » et « Bénéfice net » sont totalement absentes du DOM HTML et filtrées côté serveur via `checkActionPermission`.

---

## 8. Plan d'Implémentation Final en Sprints (1 à 2h)

```mermaid
flowchart TD
    S1["Sprint 1 : Modèles Prisma, Migration Supabase & Seed (1h30)"] --> S2["Sprint 2 : Catalogue Produits Finis & Variantes (2h00)"]
    S2 --> S3["Sprint 3 : Passerelle OF Clôturé → Stock Produits Finis (1h30)"]
    S3 --> S4["Sprint 4 : Moteur de Vente Multicanale & Déstockage (2h00)"]
    S4 --> S5["Sprint 5 : Suivi Livraison, Rapprochement COD & Colis Refusés (1h30)"]
    S5 --> S6["Sprint 6 : Échanges de Taille & Retours Clients (1h30)"]
    S6 --> S7["Sprint 7 : Dashboard Bénéfice & Analytics Multicanal (2h00)"]
```

### Détail des 7 Sprints :

- **Sprint 1 (1h30) — Schéma & Migrations Supabase** :
  - Ajout des modèles et enums dans `prisma/schema.prisma`.
  - Exécution de `prisma migrate dev --name add_commerce_module`.
  - Données de démonstration dans `prisma/seed.ts` (modèles de vêtements, tailles, variantes en stock).
- **Sprint 2 (2h00) — Catalogue & Gestion des Tailles/Couleurs** :
  - Server Actions `src/actions/commerce/catalogue.ts` avec validation Zod.
  - Calcul dynamique du stock disponible par variante (**D-002**).
  - Écran `/commerce/catalogue` avec grille visuelle, filtres de collection et seuils d'alerte.
- **Sprint 3 (1h30) — Passerelle Production Atelier → Stock Vêtement** :
  - Extension de `createOF` pour autoriser les OF sans commande client préalable (OF de collection).
  - Modification atomique de la clôture d'OF pour créditer `MouvementStockProduit` (`ENTREE_PRODUCTION`) avec calcul du coût unitaire de fabrication.
- **Sprint 4 (2h00) — Saisie de Vente Multicanale & Déstockage** :
  - Server Action `createVente` sous transaction atomique `$transaction` (contrôle de solde positif, création mouvement `VENTE` négatif).
  - Gestion des canaux (Instagram, Facebook, Boutique) et des clients express.
  - Écran de caisse et de commande en ligne `/commerce/ventes/nouvelle`.
- **Sprint 5 (1h30) — Suivi Transporteurs, Réconciliation COD & Colis Refusés** :
  - Suivi des statuts de livraison et numéros de tracking.
  - Gestion du bordereau de reversement COD (calcul du net après retenue des frais de port).
  - Traitement automatisé du cas **Colis refusé** (réintégration stock + imputation de la perte de transport).
- **Sprint 6 (1h30) — Module des Échanges de Taille & Retours** :
  - Traitement des retours avec réintégration en stock (`REMIS_EN_STOCK`) ou transfert retouche atelier.
  - Workflow d'échange de taille en 1 clic (sortie automatique de la nouvelle taille).
  - Écran `/commerce/retours`.
- **Sprint 7 (2h00) — Tableau de Bord Rentabilité, Bénéfices & RBAC** :
  - Calculs financiers agrégés : marge réelle par canal, best-sellers, coût des retours.
  - Masquage étanche des coûts et bénéfices pour le rôle `VENDEUR`.
  - Tests Vitest complets sur les calculs de marge, la réconciliation COD et les permissions.
  - Validation finale : `tsc`, `lint`, `vitest` et `build` 100% verts.

---

> **Validation requise** : Merci de confirmer si ce plan d'implémentation et ces spécifications vous conviennent pour démarrer le **Sprint 1 (Modèles Prisma & Migration)**.
