"use server";

import { prisma } from "@/lib/prisma";
import { checkActionPermission } from "@/lib/permissions";

export async function getDashboardData() {
  const authCheck = await checkActionPermission("dashboard", "read");
  if (!authCheck.allowed) {
    return {
      error: authCheck.error,
      commandesEnCours: 0,
      commandesSemaine: 0,
      caMois: 0,
      caMoisDernier: 0,
      enRetard: 0,
      totalCreances: 0,
      facturesImpayees: 0,
      commandesRecentes: [],
      alertesStockList: [],
      alertesStockCount: 0,
      facturesRetard: [],
      caParMois: [],
      prodParMois: [],
      caTotal: 0,
      totalPaye: 0,
      totalClients: 0,
      totalCommandes: 0,
      cmdEnProduction: 0,
      totalOF: 0,
      ofTermines: 0,
      totalFactures: 0,
      facturesPayees: 0,
      totalArticles: 0,
      alertesStock: 0,
    };
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

  // Commandes en cours
  const commandesEnCours = await prisma.commande.count({
    where: { deletedAt: null, statut: { in: ["CONFIRMEE", "EN_PRODUCTION"] } },
  });

  const commandesSemaine = await prisma.commande.count({
    where: {
      deletedAt: null,
      createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    },
  });

  // CA du mois
  const caMois = await prisma.factureClient.aggregate({
    where: {
      deletedAt: null,
      statut: { not: "ANNULEE" },
      dateEmission: { gte: startOfMonth },
    },
    _sum: { totalTtcMillimes: true },
  });

  const caMoisDernier = await prisma.factureClient.aggregate({
    where: {
      deletedAt: null,
      statut: { not: "ANNULEE" },
      dateEmission: { gte: startOfLastMonth, lte: endOfLastMonth },
    },
    _sum: { totalTtcMillimes: true },
  });

  // En retard
  const enRetard = await prisma.commande.count({
    where: {
      deletedAt: null,
      statut: { in: ["CONFIRMEE", "EN_PRODUCTION"] },
      dateLivraisonPrev: { lt: now },
    },
  });

  // Créances
  const creances = await prisma.factureClient.aggregate({
    where: {
      deletedAt: null,
      statut: { in: ["ENVOYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD"] },
    },
    _sum: { netAPayerMillimes: true, totalPayeMillimes: true },
  });
  const facturesImpayees = await prisma.factureClient.count({
    where: {
      deletedAt: null,
      statut: { in: ["ENVOYEE", "PARTIELLEMENT_PAYEE", "EN_RETARD"] },
    },
  });

  // Commandes récentes
  const commandesRecentes = await prisma.commande.findMany({
    where: { deletedAt: null },
    include: { client: { select: { nom: true, prenom: true } } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  // Alertes stock bas
  const articles = await prisma.article.findMany({
    where: { deletedAt: null, seuilMinimum: { gt: 0 } },
    select: { id: true, nom: true, reference: true, seuilMinimum: true },
  });

  const alertesStock = [];
  for (const art of articles) {
    const stock = await prisma.mouvementStock.aggregate({
      where: { articleId: art.id },
      _sum: { quantite: true },
    });
    const qty = stock._sum.quantite || 0;
    if (qty < art.seuilMinimum) {
      alertesStock.push({ article: art, stockActuel: qty });
    }
  }

  // Factures en retard
  const facturesRetard = await prisma.factureClient.findMany({
    where: {
      deletedAt: null,
      statut: { in: ["ENVOYEE", "EN_RETARD"] },
      dateEcheance: { lt: now },
    },
    include: { client: { select: { nom: true } } },
    take: 5,
  });

  // CA par mois (6 derniers mois)
  const caParMois = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    const ca = await prisma.factureClient.aggregate({
      where: {
        deletedAt: null,
        statut: { not: "ANNULEE" },
        dateEmission: { gte: start, lte: end },
      },
      _sum: { totalTtcMillimes: true },
    });
    caParMois.push({
      mois: start.toLocaleDateString("fr-FR", { month: "short" }),
      montant: (ca._sum.totalTtcMillimes || 0) / 1000,
      montantMillimes: ca._sum.totalTtcMillimes || 0,
    });
  }

  // Pièces produites par mois
  const prodParMois = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
    const count = await prisma.ordreFabrication.count({
      where: {
        deletedAt: null,
        statut: "TERMINE",
        dateFinReel: { gte: start, lte: end },
      },
    });
    prodParMois.push({
      mois: start.toLocaleDateString("fr-FR", { month: "short" }),
      count,
    });
  }

  const totalCreances = (creances._sum.netAPayerMillimes || 0) - (creances._sum.totalPayeMillimes || 0);

  // --- Extra stats for rapports page ---
  const [
    caTotal,
    totalPayeAgg,
    totalClients,
    totalCommandes,
    cmdEnProduction,
    totalOF,
    ofTermines,
    totalFactures,
    facturesPayees,
    totalArticles,
  ] = await Promise.all([
    prisma.factureClient.aggregate({ where: { deletedAt: null, statut: { not: "ANNULEE" } }, _sum: { totalTtcMillimes: true } }),
    prisma.factureClient.aggregate({ where: { deletedAt: null, statut: { not: "ANNULEE" } }, _sum: { totalPayeMillimes: true } }),
    prisma.client.count({ where: { deletedAt: null } }),
    prisma.commande.count({ where: { deletedAt: null } }),
    prisma.commande.count({ where: { deletedAt: null, statut: "EN_PRODUCTION" } }),
    prisma.ordreFabrication.count({ where: { deletedAt: null } }),
    prisma.ordreFabrication.count({ where: { deletedAt: null, statut: "TERMINE" } }),
    prisma.factureClient.count({ where: { deletedAt: null } }),
    prisma.factureClient.count({ where: { deletedAt: null, statut: "PAYEE" } }),
    prisma.article.count({ where: { deletedAt: null } }),
  ]);

  return {
    commandesEnCours,
    commandesSemaine,
    caMois: caMois._sum.totalTtcMillimes || 0,
    caMoisMillimes: caMois._sum.totalTtcMillimes || 0,
    caMoisDernier: caMoisDernier._sum.totalTtcMillimes || 0,
    caMoisDernierMillimes: caMoisDernier._sum.totalTtcMillimes || 0,
    enRetard,
    totalCreances: totalCreances,
    totalCreancesMillimes: totalCreances,
    facturesImpayees,
    commandesRecentes,
    alertesStockList: alertesStock,
    alertesStockCount: alertesStock.length,
    facturesRetard,
    caParMois,
    prodParMois,
    // Rapports stats
    caTotal: caTotal._sum.totalTtcMillimes || 0,
    totalPaye: totalPayeAgg._sum.totalPayeMillimes || 0,
    totalClients,
    totalCommandes,
    cmdEnProduction,
    totalOF,
    ofTermines,
    totalFactures,
    facturesPayees,
    totalArticles,
    alertesStock: alertesStock.length,
  };
}
