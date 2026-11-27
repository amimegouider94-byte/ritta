"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { genererNumero } from "@/lib/numerotation";
import { checkActionPermission } from "@/lib/permissions";

// ── Fournisseurs ─────────────────────────────────
export async function getFournisseurs(params?: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("achats", "read");
  if (!authCheck.allowed) {
    return { fournisseurs: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };
  if (params?.search) {
    where.OR = [
      { nom: { contains: params.search, mode: "insensitive" } },
      { telephone: { contains: params.search } },
    ];
  }

  const [fournisseurs, total] = await Promise.all([
    prisma.fournisseur.findMany({
      where,
      include: { _count: { select: { bonsCommande: true, articles: true } } },
      orderBy: { nom: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.fournisseur.count({ where }),
  ]);

  return { fournisseurs, total, page, pageSize };
}

export async function createFournisseur(data: {
  nom: string;
  contact?: string;
  telephone?: string;
  email?: string;
  adresse?: string;
  matriculeFiscal?: string;
  delaiLivraison?: number;
  conditionsPaiement?: string;
  notes?: string;
}) {
  const authCheck = await checkActionPermission("achats", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const f = await prisma.fournisseur.create({
      data: {
        nom: data.nom,
        contact: data.contact || null,
        telephone: data.telephone || null,
        email: data.email || null,
        adresse: data.adresse || null,
        matriculeFiscal: data.matriculeFiscal || null,
        delaiLivraison: data.delaiLivraison ?? null,
        conditionsPaiement: data.conditionsPaiement || null,
        notes: data.notes || null,
      },
    });
    revalidatePath("/achats");
    return { success: true, id: f.id };
  } catch (error) {
    console.error("Erreur création fournisseur:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function updateFournisseur(id: string, data: Record<string, unknown>) {
  const authCheck = await checkActionPermission("achats", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.fournisseur.update({ where: { id }, data });
    revalidatePath("/achats");
    return { success: true };
  } catch (error) {
    console.error("Erreur modification fournisseur:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function deleteFournisseur(id: string) {
  const authCheck = await checkActionPermission("achats", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.fournisseur.update({ where: { id }, data: { deletedAt: new Date() } });
    revalidatePath("/achats");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression fournisseur:", error);
    return { success: false, error: "Erreur." };
  }
}

// ── Bons de commande ─────────────────────────────
export async function getBonsCommande(params?: {
  search?: string;
  statut?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("achats", "read");
  if (!authCheck.allowed) {
    return { bons: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };
  if (params?.statut && params.statut !== "TOUS") where.statut = params.statut;
  if (params?.search) {
    where.OR = [
      { numero: { contains: params.search, mode: "insensitive" } },
      { fournisseur: { nom: { contains: params.search, mode: "insensitive" } } },
    ];
  }

  const [bons, total] = await Promise.all([
    prisma.bonCommande.findMany({
      where,
      include: {
        fournisseur: { select: { nom: true } },
        _count: { select: { lignes: true, receptions: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.bonCommande.count({ where }),
  ]);

  return { bons, total, page, pageSize };
}

export async function getBonCommande(id: string) {
  const authCheck = await checkActionPermission("achats", "read");
  if (!authCheck.allowed) return null;

  return prisma.bonCommande.findFirst({
    where: { id, deletedAt: null },
    include: {
      fournisseur: true,
      lignes: {
        include: {
          article: true,
        },
      },
      receptions: true,
    },
  });
}

export async function createBonCommande(data: {
  fournisseurId: string;
  dateLivrPrev?: string;
  notes?: string;
  lignes: { articleId: string; quantite: number; prixUnitMillimes: number }[];
}) {
  const authCheck = await checkActionPermission("achats", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const numero = await genererNumero("BC");
    let totalHt = 0;

    const lignesData = data.lignes.map((l) => {
      const lineTotal = Math.round(l.quantite * l.prixUnitMillimes);
      totalHt += lineTotal;
      return { articleId: l.articleId, quantite: l.quantite, prixUnitMillimes: l.prixUnitMillimes, totalMillimes: lineTotal };
    });

    const bc = await prisma.bonCommande.create({
      data: {
        numero,
        fournisseurId: data.fournisseurId,
        dateLivrPrev: data.dateLivrPrev ? new Date(data.dateLivrPrev) : null,
        notes: data.notes || null,
        totalHtMillimes: totalHt,
        lignes: { create: lignesData },
      },
    });

    revalidatePath("/achats");
    return { success: true, id: bc.id };
  } catch (error) {
    console.error("Erreur création BC:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function updateStatutBC(id: string, statut: string) {
  const authCheck = await checkActionPermission("achats", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.$transaction(async (tx) => {
      const bc = await tx.bonCommande.findUnique({
        where: { id },
        include: {
          lignes: true,
          receptions: { include: { lignes: true } },
        },
      });
      if (!bc) throw new Error("Bon de commande introuvable.");

      if (statut === "RECU" && bc.statut !== "RECU") {
        const receivedByArticle = new Map<string, number>();
        for (const rec of bc.receptions) {
          for (const rl of rec.lignes) {
            receivedByArticle.set(
              rl.articleId,
              (receivedByArticle.get(rl.articleId) ?? 0) + rl.quantiteRecue
            );
          }
        }

        for (const ligne of bc.lignes) {
          const alreadyReceived = receivedByArticle.get(ligne.articleId) ?? 0;
          const remaining = ligne.quantite - alreadyReceived;
          if (remaining > 0) {
            const stockResult = await tx.mouvementStock.aggregate({
              where: { articleId: ligne.articleId },
              _sum: { quantite: true },
            });
            const currentStock = stockResult._sum.quantite ?? 0;

            await tx.mouvementStock.create({
              data: {
                articleId: ligne.articleId,
                type: "RECEPTION",
                quantite: remaining,
                quantiteAvant: currentStock,
                reference: bc.numero,
                motif: `Réception BC ${bc.numero}`,
                userId: authCheck.session.user.id,
              },
            });
          }
        }
      }

      await tx.bonCommande.update({
        where: { id },
        data: { statut: statut as "BROUILLON" | "ENVOYE" | "PARTIELLEMENT_RECU" | "RECU" | "ANNULE" },
      });
    });

    revalidatePath("/achats");
    revalidatePath("/stock");
    return { success: true };
  } catch (error) {
    console.error("Erreur MAJ BC:", error);
    return { success: false, error: "Erreur." };
  }
}

// ── Bons de réception ────────────────────────────
export async function createBonReception(data: {
  bonCommandeId?: string;
  notes?: string;
  lignes: { articleId: string; quantiteRecue: number; prixUnitMillimes: number }[];
  userId?: string;
}) {
  const authCheck = await checkActionPermission("achats", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const finalUserId = data.userId || authCheck.session.user.id;

  try {
    const numero = await genererNumero("BR");

    await prisma.$transaction(async (tx) => {
      let fournisseurId: string | null = null;
      const bc = data.bonCommandeId
        ? await tx.bonCommande.findUnique({
            where: { id: data.bonCommandeId },
            include: {
              lignes: true,
              receptions: {
                include: { lignes: true },
              },
            },
          })
        : null;

      if (bc) {
        fournisseurId = bc.fournisseurId;
      }

      const lignesData = data.lignes.map((l) => ({
        articleId: l.articleId,
        quantiteRecue: l.quantiteRecue,
        prixUnitMillimes: l.prixUnitMillimes,
        totalMillimes: Math.round(l.quantiteRecue * l.prixUnitMillimes),
      }));

      await tx.bonReception.create({
        data: {
          numero,
          bonCommandeId: data.bonCommandeId || null,
          fournisseurId,
          notes: data.notes || null,
          statut: "VALIDE",
          lignes: { create: lignesData },
        },
      });

      // Create stock movements atomically
      for (const l of data.lignes) {
        const stockResult = await tx.mouvementStock.aggregate({
          where: { articleId: l.articleId },
          _sum: { quantite: true },
        });
        const stockAvant = stockResult._sum.quantite || 0;

        await tx.mouvementStock.create({
          data: {
            articleId: l.articleId,
            type: "RECEPTION",
            quantite: l.quantiteRecue,
            quantiteAvant: stockAvant,
            coutUnitaire: l.prixUnitMillimes,
            reference: numero,
            motif: "Réception fournisseur",
            userId: finalUserId,
          },
        });
      }

      // Synchronisation du statut du Bon de Commande
      if (bc) {
        const totalOrdered = bc.lignes.reduce((acc: number, ligne) => acc + ligne.quantite, 0);
        const prevReceived = bc.receptions.reduce((acc: number, r) => {
          return acc + r.lignes.reduce((lAcc: number, l) => lAcc + l.quantiteRecue, 0);
        }, 0);
        const currentReceived = data.lignes.reduce((acc: number, l) => acc + l.quantiteRecue, 0);
        const totalReceived = prevReceived + currentReceived;

        const newBcStatut = totalReceived >= totalOrdered
          ? "RECU"
          : totalReceived > 0
            ? "PARTIELLEMENT_RECU"
            : bc.statut;

        if (newBcStatut !== bc.statut) {
          await tx.bonCommande.update({
            where: { id: bc.id },
            data: { statut: newBcStatut as "RECU" | "PARTIELLEMENT_RECU" },
          });
        }
      }
    });

    revalidatePath("/achats");
    revalidatePath("/stock");
    return { success: true };
  } catch (error) {
    console.error("Erreur création BR:", error);
    return { success: false, error: "Erreur." };
  }
}
