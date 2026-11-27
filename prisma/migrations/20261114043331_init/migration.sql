-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PROPRIETAIRE', 'COMPTABLE', 'CHEF_ATELIER', 'MAGASINIER', 'VENDEUR');

-- CreateEnum
CREATE TYPE "TypeClient" AS ENUM ('PARTICULIER', 'PROFESSIONNEL');

-- CreateEnum
CREATE TYPE "CategorieArticle" AS ENUM ('TISSU', 'DOUBLURE', 'FIL', 'BOUTON', 'FERMETURE', 'ETIQUETTE', 'EMBALLAGE', 'ELASTIQUE', 'AUTRE');

-- CreateEnum
CREATE TYPE "UniteArticle" AS ENUM ('METRE', 'PIECE', 'BOBINE', 'KG', 'ROULEAU');

-- CreateEnum
CREATE TYPE "TypeMouvement" AS ENUM ('ENTREE', 'SORTIE', 'AJUSTEMENT', 'RETOUR', 'COUPE_OF', 'RECEPTION', 'INVENTAIRE');

-- CreateEnum
CREATE TYPE "CategorieModele" AS ENUM ('CHEMISE', 'PANTALON', 'ROBE', 'VESTE', 'JUPE', 'COSTUME', 'UNIFORME', 'RETOUCHE', 'AUTRE');

-- CreateEnum
CREATE TYPE "StatutDevis" AS ENUM ('BROUILLON', 'ENVOYE', 'ACCEPTE', 'REFUSE', 'EXPIRE');

-- CreateEnum
CREATE TYPE "TypeCommande" AS ENUM ('SUR_MESURE', 'RETOUCHE', 'SERIE', 'FACON');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('BROUILLON', 'CONFIRMEE', 'EN_PRODUCTION', 'PRETE', 'LIVREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutOF" AS ENUM ('EN_ATTENTE', 'COUPE', 'MONTAGE', 'FINITION', 'REPASSAGE', 'CONTROLE', 'EMBALLAGE', 'TERMINE');

-- CreateEnum
CREATE TYPE "TypeEtape" AS ENUM ('COUPE', 'MONTAGE', 'FINITION', 'REPASSAGE', 'CONTROLE_QUALITE', 'EMBALLAGE');

-- CreateEnum
CREATE TYPE "StatutEtape" AS ENUM ('EN_ATTENTE', 'EN_COURS', 'TERMINE', 'BLOQUE');

-- CreateEnum
CREATE TYPE "StatutBesoin" AS ENUM ('EN_ATTENTE', 'COMMANDE', 'RECU', 'COUVERT');

-- CreateEnum
CREATE TYPE "StatutBonCommande" AS ENUM ('BROUILLON', 'ENVOYE', 'PARTIELLEMENT_RECU', 'RECU', 'ANNULE');

-- CreateEnum
CREATE TYPE "StatutReception" AS ENUM ('BROUILLON', 'VALIDE');

-- CreateEnum
CREATE TYPE "TypeFacture" AS ENUM ('DEVIS', 'FACTURE', 'FACTURE_ACOMPTE', 'AVOIR', 'BON_LIVRAISON');

-- CreateEnum
CREATE TYPE "StatutFacture" AS ENUM ('BROUILLON', 'ENVOYEE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'EN_RETARD', 'ANNULEE');

-- CreateEnum
CREATE TYPE "ModePaiement" AS ENUM ('ESPECES', 'CHEQUE', 'VIREMENT', 'EFFET', 'AUTRE');

-- CreateEnum
CREATE TYPE "StatutFactureFourn" AS ENUM ('EN_ATTENTE', 'PARTIELLEMENT_PAYEE', 'PAYEE', 'EN_RETARD');

-- CreateEnum
CREATE TYPE "PosteEmploye" AS ENUM ('COUPEUR', 'COUTURIER', 'FINISSEUR', 'REPASSEUSE', 'CONTROLEUR', 'AUTRE');

-- CreateEnum
CREATE TYPE "ModeRemuneration" AS ENUM ('MENSUEL', 'JOURNALIER', 'A_LA_PIECE');

-- CreateEnum
CREATE TYPE "StatutEtatPaie" AS ENUM ('BROUILLON', 'VALIDE', 'PAYE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" TIMESTAMP(3),
    "password" TEXT,
    "image" TEXT,
    "role" "Role" NOT NULL DEFAULT 'VENDEUR',
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "Societe" (
    "id" TEXT NOT NULL,
    "raisonSociale" TEXT NOT NULL,
    "matriculeFiscal" TEXT,
    "registreCommerce" TEXT,
    "adresse" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "rib" TEXT,
    "logo" TEXT,
    "tvaDefaut" INTEGER NOT NULL DEFAULT 19,
    "timbreFiscal" INTEGER NOT NULL DEFAULT 1000,
    "timbreActif" BOOLEAN NOT NULL DEFAULT true,
    "rasDefaut" INTEGER NOT NULL DEFAULT 0,
    "rasActif" BOOLEAN NOT NULL DEFAULT false,
    "rasSeuilMillimes" INTEGER NOT NULL DEFAULT 1000000,
    "frauxGenerauxPct" INTEGER NOT NULL DEFAULT 15,
    "margeCiblePct" INTEGER NOT NULL DEFAULT 30,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Societe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "type" "TypeClient" NOT NULL DEFAULT 'PARTICULIER',
    "nom" TEXT NOT NULL,
    "prenom" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "adresse" TEXT,
    "matriculeFiscal" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mesure" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "dateReleve" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "poitrine" DOUBLE PRECISION,
    "taille" DOUBLE PRECISION,
    "hanches" DOUBLE PRECISION,
    "epaule" DOUBLE PRECISION,
    "longManche" DOUBLE PRECISION,
    "longJambe" DOUBLE PRECISION,
    "entrejambe" DOUBLE PRECISION,
    "cou" DOUBLE PRECISION,
    "poignet" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mesure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fournisseur" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "contact" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "adresse" TEXT,
    "matriculeFiscal" TEXT,
    "delaiLivraison" INTEGER,
    "conditionsPaiement" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Fournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TarifFournisseur" (
    "id" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "prixMillimes" INTEGER NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TarifFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" "CategorieArticle" NOT NULL,
    "unite" "UniteArticle" NOT NULL,
    "laize" DOUBLE PRECISION,
    "seuilMinimum" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "emplacement" TEXT,
    "fournisseurId" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VarianteArticle" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "couleur" TEXT,
    "laize" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VarianteArticle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MouvementStock" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "type" "TypeMouvement" NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "quantiteAvant" DOUBLE PRECISION NOT NULL,
    "coutUnitaire" INTEGER NOT NULL DEFAULT 0,
    "reference" TEXT,
    "motif" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ofEtapeId" TEXT,

    CONSTRAINT "MouvementStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Modele" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" "CategorieModele" NOT NULL,
    "description" TEXT,
    "photo" TEXT,
    "taillesDisponibles" TEXT,
    "tempsCoupeMins" INTEGER NOT NULL DEFAULT 0,
    "tempsMontMins" INTEGER NOT NULL DEFAULT 0,
    "tempsFinMins" INTEGER NOT NULL DEFAULT 0,
    "tempsRepMins" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Modele_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneNomenclature" (
    "id" TEXT NOT NULL,
    "modeleId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "quantiteParPiece" DOUBLE PRECISION NOT NULL,
    "chutePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LigneNomenclature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Devis" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "dateValidite" TIMESTAMP(3) NOT NULL,
    "statut" "StatutDevis" NOT NULL DEFAULT 'BROUILLON',
    "notes" TEXT,
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "tvaMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalTtcMillimes" INTEGER NOT NULL DEFAULT 0,
    "convertEnCmd" BOOLEAN NOT NULL DEFAULT false,
    "commandeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Devis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneDevis" (
    "id" TEXT NOT NULL,
    "devisId" TEXT NOT NULL,
    "modeleId" TEXT,
    "description" TEXT NOT NULL,
    "taille" TEXT,
    "quantite" DOUBLE PRECISION NOT NULL,
    "prixUnitaireHt" INTEGER NOT NULL,
    "remisePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvaPct" INTEGER NOT NULL DEFAULT 19,
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneDevis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Commande" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "type" "TypeCommande" NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'BROUILLON',
    "dateLivraisonPrev" TIMESTAMP(3),
    "acompteMillimes" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "piecesJointes" TEXT,
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "tvaMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalTtcMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneCommande" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "modeleId" TEXT,
    "description" TEXT NOT NULL,
    "taille" TEXT,
    "quantite" DOUBLE PRECISION NOT NULL,
    "prixUnitaireHt" INTEGER NOT NULL,
    "remisePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvaPct" INTEGER NOT NULL DEFAULT 19,
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneCommande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdreFabrication" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "statut" "StatutOF" NOT NULL DEFAULT 'EN_ATTENTE',
    "quantite" INTEGER NOT NULL,
    "modeleNom" TEXT NOT NULL,
    "taille" TEXT,
    "dateDebutPrev" TIMESTAMP(3),
    "dateFinPrev" TIMESTAMP(3),
    "dateDebutReel" TIMESTAMP(3),
    "dateFinReel" TIMESTAMP(3),
    "notes" TEXT,
    "coutMatieresReel" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OrdreFabrication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtapeProduction" (
    "id" TEXT NOT NULL,
    "ofId" TEXT NOT NULL,
    "type" "TypeEtape" NOT NULL,
    "statut" "StatutEtape" NOT NULL DEFAULT 'EN_ATTENTE',
    "employeId" TEXT,
    "dateDebutPrev" TIMESTAMP(3),
    "dateFinPrev" TIMESTAMP(3),
    "dateDebutReel" TIMESTAMP(3),
    "dateFinReel" TIMESTAMP(3),
    "tempsPasseMins" INTEGER NOT NULL DEFAULT 0,
    "rebuts" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EtapeProduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BesoinFourniture" (
    "id" TEXT NOT NULL,
    "ofId" TEXT,
    "articleId" TEXT NOT NULL,
    "besoinBrut" DOUBLE PRECISION NOT NULL,
    "stockDisponible" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dejaCommande" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "besoinNet" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "statut" "StatutBesoin" NOT NULL DEFAULT 'EN_ATTENTE',
    "manuel" BOOLEAN NOT NULL DEFAULT false,
    "valideParId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BesoinFourniture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonCommande" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "statut" "StatutBonCommande" NOT NULL DEFAULT 'BROUILLON',
    "dateCommande" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateLivrPrev" TIMESTAMP(3),
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "BonCommande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneBonCommande" (
    "id" TEXT NOT NULL,
    "bonCommandeId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "quantiteRecue" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prixUnitMillimes" INTEGER NOT NULL,
    "totalMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneBonCommande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonReception" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "bonCommandeId" TEXT,
    "fournisseurId" TEXT,
    "dateReception" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statut" "StatutReception" NOT NULL DEFAULT 'BROUILLON',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BonReception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneBonReception" (
    "id" TEXT NOT NULL,
    "bonReceptionId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "quantiteRecue" DOUBLE PRECISION NOT NULL,
    "prixUnitMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneBonReception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureClient" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "type" "TypeFacture" NOT NULL DEFAULT 'FACTURE',
    "clientId" TEXT NOT NULL,
    "commandeId" TEXT,
    "statut" "StatutFacture" NOT NULL DEFAULT 'BROUILLON',
    "dateEmission" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateEcheance" TIMESTAMP(3),
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "tvaMillimes" INTEGER NOT NULL DEFAULT 0,
    "timbreMillimes" INTEGER NOT NULL DEFAULT 0,
    "rasMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalTtcMillimes" INTEGER NOT NULL DEFAULT 0,
    "netAPayerMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalPayeMillimes" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "FactureClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneFacture" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "prixUnitHtMillimes" INTEGER NOT NULL,
    "remisePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tvaPct" INTEGER NOT NULL DEFAULT 19,
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalTtcMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneFacture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Paiement" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "montantMillimes" INTEGER NOT NULL,
    "mode" "ModePaiement" NOT NULL,
    "dateReglement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Avoir" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "factureOrigineId" TEXT NOT NULL,
    "montantMillimes" INTEGER NOT NULL,
    "motif" TEXT,
    "dateEmission" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Avoir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FactureFournisseur" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "fournisseurId" TEXT NOT NULL,
    "bonReceptionId" TEXT,
    "dateFacture" TIMESTAMP(3) NOT NULL,
    "dateEcheance" TIMESTAMP(3),
    "totalHtMillimes" INTEGER NOT NULL DEFAULT 0,
    "tvaMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalTtcMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalPayeMillimes" INTEGER NOT NULL DEFAULT 0,
    "statut" "StatutFactureFourn" NOT NULL DEFAULT 'EN_ATTENTE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FactureFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaiementFournisseur" (
    "id" TEXT NOT NULL,
    "factureId" TEXT NOT NULL,
    "montantMillimes" INTEGER NOT NULL,
    "mode" "ModePaiement" NOT NULL,
    "dateReglement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reference" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaiementFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sequence" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "dernier" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Sequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employe" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "poste" "PosteEmploye" NOT NULL,
    "telephone" TEXT,
    "email" TEXT,
    "dateEmbauche" TIMESTAMP(3),
    "modeRemuneration" "ModeRemuneration" NOT NULL,
    "salaireBase" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Employe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BaremePiece" (
    "id" TEXT NOT NULL,
    "employeId" TEXT NOT NULL,
    "modeleId" TEXT NOT NULL,
    "typeEtape" "TypeEtape" NOT NULL,
    "montantMillimes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BaremePiece_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtatPaie" (
    "id" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3) NOT NULL,
    "statut" "StatutEtatPaie" NOT NULL DEFAULT 'BROUILLON',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EtatPaie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneEtatPaie" (
    "id" TEXT NOT NULL,
    "etatPaieId" TEXT NOT NULL,
    "employeId" TEXT NOT NULL,
    "nbJours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "nbPieces" INTEGER NOT NULL DEFAULT 0,
    "montantMillimes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LigneEtatPaie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entite" TEXT NOT NULL,
    "entiteId" TEXT,
    "details" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "Article_reference_key" ON "Article"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Devis_numero_key" ON "Devis"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Devis_commandeId_key" ON "Devis"("commandeId");

-- CreateIndex
CREATE UNIQUE INDEX "Commande_numero_key" ON "Commande"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "OrdreFabrication_numero_key" ON "OrdreFabrication"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "BonCommande_numero_key" ON "BonCommande"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "BonReception_numero_key" ON "BonReception"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "FactureClient_numero_key" ON "FactureClient"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Avoir_numero_key" ON "Avoir"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "FactureFournisseur_numero_key" ON "FactureFournisseur"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "Sequence_type_annee_key" ON "Sequence"("type", "annee");

-- CreateIndex
CREATE UNIQUE INDEX "BaremePiece_employeId_modeleId_typeEtape_key" ON "BaremePiece"("employeId", "modeleId", "typeEtape");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mesure" ADD CONSTRAINT "Mesure_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TarifFournisseur" ADD CONSTRAINT "TarifFournisseur_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TarifFournisseur" ADD CONSTRAINT "TarifFournisseur_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VarianteArticle" ADD CONSTRAINT "VarianteArticle_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStock" ADD CONSTRAINT "MouvementStock_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStock" ADD CONSTRAINT "MouvementStock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStock" ADD CONSTRAINT "MouvementStock_ofEtapeId_fkey" FOREIGN KEY ("ofEtapeId") REFERENCES "EtapeProduction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneNomenclature" ADD CONSTRAINT "LigneNomenclature_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "Modele"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneNomenclature" ADD CONSTRAINT "LigneNomenclature_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneDevis" ADD CONSTRAINT "LigneDevis_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commande" ADD CONSTRAINT "Commande_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "Modele"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdreFabrication" ADD CONSTRAINT "OrdreFabrication_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapeProduction" ADD CONSTRAINT "EtapeProduction_ofId_fkey" FOREIGN KEY ("ofId") REFERENCES "OrdreFabrication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapeProduction" ADD CONSTRAINT "EtapeProduction_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "Employe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BesoinFourniture" ADD CONSTRAINT "BesoinFourniture_ofId_fkey" FOREIGN KEY ("ofId") REFERENCES "OrdreFabrication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BesoinFourniture" ADD CONSTRAINT "BesoinFourniture_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonCommande" ADD CONSTRAINT "BonCommande_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneBonCommande" ADD CONSTRAINT "LigneBonCommande_bonCommandeId_fkey" FOREIGN KEY ("bonCommandeId") REFERENCES "BonCommande"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneBonCommande" ADD CONSTRAINT "LigneBonCommande_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonReception" ADD CONSTRAINT "BonReception_bonCommandeId_fkey" FOREIGN KEY ("bonCommandeId") REFERENCES "BonCommande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneBonReception" ADD CONSTRAINT "LigneBonReception_bonReceptionId_fkey" FOREIGN KEY ("bonReceptionId") REFERENCES "BonReception"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneBonReception" ADD CONSTRAINT "LigneBonReception_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureClient" ADD CONSTRAINT "FactureClient_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureClient" ADD CONSTRAINT "FactureClient_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureClient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Avoir" ADD CONSTRAINT "Avoir_factureOrigineId_fkey" FOREIGN KEY ("factureOrigineId") REFERENCES "FactureClient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureFournisseur" ADD CONSTRAINT "FactureFournisseur_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FactureFournisseur" ADD CONSTRAINT "FactureFournisseur_bonReceptionId_fkey" FOREIGN KEY ("bonReceptionId") REFERENCES "BonReception"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaiementFournisseur" ADD CONSTRAINT "PaiementFournisseur_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "FactureFournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BaremePiece" ADD CONSTRAINT "BaremePiece_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "Employe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BaremePiece" ADD CONSTRAINT "BaremePiece_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "Modele"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneEtatPaie" ADD CONSTRAINT "LigneEtatPaie_etatPaieId_fkey" FOREIGN KEY ("etatPaieId") REFERENCES "EtatPaie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneEtatPaie" ADD CONSTRAINT "LigneEtatPaie_employeId_fkey" FOREIGN KEY ("employeId") REFERENCES "Employe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
