-- CreateEnum
CREATE TYPE "CanalVente" AS ENUM ('BOUTIQUE_ATELIER', 'INSTAGRAM', 'FACEBOOK', 'SITE_WEB', 'WHATSAPP', 'DEPOT_VENTE', 'AUTRE');

-- CreateEnum
CREATE TYPE "StatutVente" AS ENUM ('ENREGISTREE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "StatutLivraison" AS ENUM ('NON_LIVRABLE', 'A_EXPEDIER', 'EXPEDIE', 'EN_COURS', 'LIVRE', 'RETOURNE_REFUSE');

-- CreateEnum
CREATE TYPE "StatutCodReversement" AS ENUM ('NON_APPLICABLE', 'A_ENCAISSER_TRANSPORTEUR', 'REVERSE_ENCAISSE', 'PERDU_COLIS_REFUSE');

-- CreateEnum
CREATE TYPE "TypeRetourCommerce" AS ENUM ('ECHANGE_TAILLE', 'COLIS_REFUSE_NPAI', 'RETOUCHE_COUTURE', 'REMBOURSEMENT_DEFAUT', 'CHANGEMENT_AVIS');

-- CreateEnum
CREATE TYPE "DestinationPieceRetour" AS ENUM ('REMIS_EN_STOCK', 'RETOUCHE_ATELIER', 'DEFFECTUEUX_PERTE');

-- CreateEnum
CREATE TYPE "TypeMouvementProduit" AS ENUM ('ENTREE_PRODUCTION', 'VENTE', 'RETOUR_CLIENT', 'ECHANGE_SORTIE', 'AJUSTEMENT_INVENTAIRE', 'REBUT_DEGRADATION');

-- CreateEnum
CREATE TYPE "DepotStock" AS ENUM ('ATELIER', 'BOUTIQUE', 'RESERVE_WEB');

-- DropForeignKey
ALTER TABLE "OrdreFabrication" DROP CONSTRAINT "OrdreFabrication_commandeId_fkey";

-- AlterTable
ALTER TABLE "OrdreFabrication" ADD COLUMN     "varianteProduitId" TEXT,
ALTER COLUMN "commandeId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ProduitFini" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "collection" TEXT,
    "description" TEXT,
    "modeleId" TEXT,
    "prixVenteTtc" INTEGER NOT NULL,
    "coutMatiereEstime" INTEGER NOT NULL DEFAULT 0,
    "coutMoFixeMillimes" INTEGER NOT NULL DEFAULT 0,
    "fraisAccessoires" INTEGER NOT NULL DEFAULT 0,
    "coutRevientEstime" INTEGER NOT NULL DEFAULT 0,
    "typeGrilleTailles" TEXT NOT NULL DEFAULT 'LETTRES',
    "photoPrincipale" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ProduitFini_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VarianteProduit" (
    "id" TEXT NOT NULL,
    "produitFiniId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "taille" TEXT NOT NULL,
    "couleur" TEXT NOT NULL,
    "codeBarre" TEXT,
    "depot" "DepotStock" NOT NULL DEFAULT 'ATELIER',
    "seuilAlerte" INTEGER NOT NULL DEFAULT 2,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "VarianteProduit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MouvementStockProduit" (
    "id" TEXT NOT NULL,
    "varianteId" TEXT NOT NULL,
    "type" "TypeMouvementProduit" NOT NULL,
    "quantite" INTEGER NOT NULL,
    "quantiteAvant" INTEGER NOT NULL,
    "coutUnitaireRevient" INTEGER NOT NULL DEFAULT 0,
    "referenceDoc" TEXT,
    "motif" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MouvementStockProduit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vente" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "canal" "CanalVente" NOT NULL DEFAULT 'BOUTIQUE_ATELIER',
    "statut" "StatutVente" NOT NULL DEFAULT 'ENREGISTREE',
    "dateVente" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "clientId" TEXT,
    "nomContactDirect" TEXT,
    "handleSocial" TEXT,
    "telephoneContact" TEXT,
    "totalArticlesBrut" INTEGER NOT NULL,
    "remiseMillimes" INTEGER NOT NULL DEFAULT 0,
    "totalArticlesNet" INTEGER NOT NULL,
    "fraisLivraisonClient" INTEGER NOT NULL DEFAULT 0,
    "montantTotalClient" INTEGER NOT NULL,
    "coutRevientArticles" INTEGER NOT NULL DEFAULT 0,
    "coutLivraisonReel" INTEGER NOT NULL DEFAULT 0,
    "commissionPlateforme" INTEGER NOT NULL DEFAULT 0,
    "beneficeNetReel" INTEGER NOT NULL DEFAULT 0,
    "transporteur" TEXT,
    "numeroSuiviColis" TEXT,
    "statutLivraison" "StatutLivraison" NOT NULL DEFAULT 'NON_LIVRABLE',
    "dateExpedition" TIMESTAMP(3),
    "dateLivraisonReelle" TIMESTAMP(3),
    "adresseLivraison" TEXT,
    "villeLivraison" TEXT,
    "statutCod" "StatutCodReversement" NOT NULL DEFAULT 'NON_APPLICABLE',
    "dateReversementCod" TIMESTAMP(3),
    "referenceBordereauCod" TEXT,
    "montantNetReverseCod" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Vente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneVente" (
    "id" TEXT NOT NULL,
    "venteId" TEXT NOT NULL,
    "varianteId" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prixUnitaireVente" INTEGER NOT NULL,
    "coutUnitaireRevient" INTEGER NOT NULL,
    "remiseLignePct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalLigneNet" INTEGER NOT NULL,
    "margeLigne" INTEGER NOT NULL,

    CONSTRAINT "LigneVente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RetourCommerce" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "venteId" TEXT NOT NULL,
    "typeRetour" "TypeRetourCommerce" NOT NULL DEFAULT 'ECHANGE_TAILLE',
    "dateRetour" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "motifDetaille" TEXT,
    "montantRembourse" INTEGER NOT NULL DEFAULT 0,
    "fraisRetourPerdus" INTEGER NOT NULL DEFAULT 0,
    "varianteEchangeId" TEXT,
    "notes" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "RetourCommerce_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneRetour" (
    "id" TEXT NOT NULL,
    "retourId" TEXT NOT NULL,
    "varianteId" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "destination" "DestinationPieceRetour" NOT NULL DEFAULT 'REMIS_EN_STOCK',
    "observation" TEXT,

    CONSTRAINT "LigneRetour_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProduitFini_reference_key" ON "ProduitFini"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "VarianteProduit_sku_key" ON "VarianteProduit"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "VarianteProduit_codeBarre_key" ON "VarianteProduit"("codeBarre");

-- CreateIndex
CREATE INDEX "MouvementStockProduit_varianteId_createdAt_idx" ON "MouvementStockProduit"("varianteId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Vente_numero_key" ON "Vente"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "RetourCommerce_numero_key" ON "RetourCommerce"("numero");

-- AddForeignKey
ALTER TABLE "OrdreFabrication" ADD CONSTRAINT "OrdreFabrication_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdreFabrication" ADD CONSTRAINT "OrdreFabrication_varianteProduitId_fkey" FOREIGN KEY ("varianteProduitId") REFERENCES "VarianteProduit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProduitFini" ADD CONSTRAINT "ProduitFini_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "Modele"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VarianteProduit" ADD CONSTRAINT "VarianteProduit_produitFiniId_fkey" FOREIGN KEY ("produitFiniId") REFERENCES "ProduitFini"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStockProduit" ADD CONSTRAINT "MouvementStockProduit_varianteId_fkey" FOREIGN KEY ("varianteId") REFERENCES "VarianteProduit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStockProduit" ADD CONSTRAINT "MouvementStockProduit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vente" ADD CONSTRAINT "Vente_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vente" ADD CONSTRAINT "Vente_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneVente" ADD CONSTRAINT "LigneVente_venteId_fkey" FOREIGN KEY ("venteId") REFERENCES "Vente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneVente" ADD CONSTRAINT "LigneVente_varianteId_fkey" FOREIGN KEY ("varianteId") REFERENCES "VarianteProduit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetourCommerce" ADD CONSTRAINT "RetourCommerce_venteId_fkey" FOREIGN KEY ("venteId") REFERENCES "Vente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetourCommerce" ADD CONSTRAINT "RetourCommerce_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetourCommerce" ADD CONSTRAINT "RetourCommerce_varianteEchangeId_fkey" FOREIGN KEY ("varianteEchangeId") REFERENCES "VarianteProduit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneRetour" ADD CONSTRAINT "LigneRetour_retourId_fkey" FOREIGN KEY ("retourId") REFERENCES "RetourCommerce"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneRetour" ADD CONSTRAINT "LigneRetour_varianteId_fkey" FOREIGN KEY ("varianteId") REFERENCES "VarianteProduit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
