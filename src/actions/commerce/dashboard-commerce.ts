"use server";

import { prisma } from "@/lib/prisma";
import { checkActionPermission, type RoleName } from "@/lib/permissions";
import { StatutCodReversement, StatutLivraison, StatutVente } from "@prisma/client";

function canViewCosts(role: RoleName): boolean {
  return role === "PROPRIETAIRE" || role === "COMPTABLE";
}

export async function getDashboardCommerce() {
  const authCheck = await checkActionPermission("commerce", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const showCosts = canViewCosts(authCheck.session.user.role);
  const now = new Date();
  const debutMois = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    ventesMois,
    retoursMoisCount,
    codEnAttenteAgg,
    colisEnCours,
    variantes,
    sumsStock,
  ] = await Promise.all([
    prisma.vente.findMany({
      where: {
        deletedAt: null,
        statut: { not: StatutVente.ANNULEE },
        dateVente: { gte: debutMois },
      },
      include: {
        lignes: { select: { quantite: true } },
      },
    }),
    prisma.retourCommerce.count({
      where: { deletedAt: null, dateRetour: { gte: debutMois } },
    }),
    prisma.vente.aggregate({
      where: {
        deletedAt: null,
        statutCod: StatutCodReversement.A_ENCAISSER_TRANSPORTEUR,
      },
      _sum: { montantTotalClient: true },
      _count: { id: true },
    }),
    prisma.vente.findMany({
      where: {
        deletedAt: null,
        statutLivraison: {
          in: [
            StatutLivraison.A_EXPEDIER,
            StatutLivraison.EXPEDIE,
            StatutLivraison.EN_COURS,
          ],
        },
      },
      select: {
        id: true,
        numero: true,
        canal: true,
        nomContactDirect: true,
        client: { select: { nom: true } },
        transporteur: true,
        numeroSuiviColis: true,
        statutLivraison: true,
        montantTotalClient: true,
        dateVente: true,
      },
      orderBy: { dateVente: "desc" },
      take: 10,
    }),
    prisma.varianteProduit.findMany({
      where: { deletedAt: null, produitFini: { deletedAt: null, actif: true } },
      include: {
        produitFini: { select: { id: true, nom: true, reference: true } },
      },
    }),
    prisma.mouvementStockProduit.groupBy({
      by: ["varianteId"],
      _sum: { quantite: true },
    }),
  ]);

  let caMoisMillimes = 0;
  let beneficeNetMoisMillimes = 0;
  let coutRevientMoisMillimes = 0;
  let coutColisRefusesMoisMillimes = 0;
  let piecesVenduesMois = 0;

  const canauxMap = new Map<
    string,
    { canal: string; nbVentes: number; caMillimes: number; beneficeMillimes: number }
  >();

  for (const v of ventesMois) {
    const isRefused = v.statutCod === StatutCodReversement.PERDU_COLIS_REFUSE;
    if (!isRefused) {
      caMoisMillimes += v.montantTotalClient;
      coutRevientMoisMillimes += v.coutRevientArticles;
      piecesVenduesMois += v.lignes.reduce((s, l) => s + l.quantite, 0);
    } else {
      coutColisRefusesMoisMillimes += v.coutLivraisonReel;
    }
    beneficeNetMoisMillimes += v.beneficeNetReel;

    const entry = canauxMap.get(v.canal) || {
      canal: v.canal,
      nbVentes: 0,
      caMillimes: 0,
      beneficeMillimes: 0,
    };
    entry.nbVentes += 1;
    if (!isRefused) entry.caMillimes += v.montantTotalClient;
    entry.beneficeMillimes += v.beneficeNetReel;
    canauxMap.set(v.canal, entry);
  }

  const nbVentesMois = ventesMois.length;
  const tauxRetourPct =
    nbVentesMois > 0 ? Math.round((retoursMoisCount / nbVentesMois) * 1000) / 10 : 0;
  const margeBrutePct =
    caMoisMillimes > 0
      ? Math.round(((caMoisMillimes - coutRevientMoisMillimes) / caMoisMillimes) * 1000) / 10
      : 0;

  const stockMap = new Map(sumsStock.map((s) => [s.varianteId, s._sum.quantite ?? 0]));
  const alertesStock = variantes
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      taille: v.taille,
      couleur: v.couleur,
      seuilAlerte: v.seuilAlerte,
      stockDisponible: stockMap.get(v.id) ?? 0,
      produitFini: v.produitFini,
    }))
    .filter((v) => v.stockDisponible <= v.seuilAlerte)
    .sort((a, b) => a.stockDisponible - b.stockDisponible)
    .slice(0, 12);

  return {
    success: true as const,
    canViewCosts: showCosts,
    data: {
      caMoisMillimes,
      beneficeNetMoisMillimes: showCosts ? beneficeNetMoisMillimes : undefined,
      margeBrutePct: showCosts ? margeBrutePct : undefined,
      coutColisRefusesMoisMillimes: showCosts ? coutColisRefusesMoisMillimes : undefined,
      piecesVenduesMois,
      nbVentesMois,
      nbRetoursMois: retoursMoisCount,
      tauxRetourPct,
      codAEncaisserMillimes: codEnAttenteAgg._sum.montantTotalClient ?? 0,
      codEnAttenteCount: codEnAttenteAgg._count.id,
      repartitionCanaux: Array.from(canauxMap.values()).map((c) => ({
        canal: c.canal,
        nbVentes: c.nbVentes,
        caMillimes: c.caMillimes,
        beneficeMillimes: showCosts ? c.beneficeMillimes : undefined,
      })),
      alertesStock,
      colisEnCours,
    },
  };
}
