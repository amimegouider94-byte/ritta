"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkActionPermission } from "@/lib/permissions";

export async function getBesoins(params?: {
  statut?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("besoins", "read");
  if (!authCheck.allowed) {
    return { besoins: [], total: 0, page: 1, pageSize: 30, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 30;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = {};
  if (params?.statut && params.statut !== "TOUS") where.statut = params.statut;

  const [besoins, total] = await Promise.all([
    prisma.besoinFourniture.findMany({
      where,
      include: {
        article: { select: { nom: true, reference: true, unite: true } },
        of: { select: { numero: true, modeleNom: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.besoinFourniture.count({ where }),
  ]);

  return { besoins, total, page, pageSize };
}

export async function updateBesoinStatut(id: string, statut: string) {
  const authCheck = await checkActionPermission("besoins", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.besoinFourniture.update({
      where: { id },
      data: { statut: statut as "EN_ATTENTE" | "COMMANDE" | "RECU" | "COUVERT" },
    });
    revalidatePath("/besoins");
    return { success: true };
  } catch (error) {
    console.error("Erreur MAJ besoin:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function createBesoinManuel(data: {
  articleId: string;
  besoinBrut: number;
  notes?: string;
}) {
  const authCheck = await checkActionPermission("besoins", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    // Get current stock
    const stockResult = await prisma.mouvementStock.aggregate({
      where: { articleId: data.articleId },
      _sum: { quantite: true },
    });
    const stockDispo = stockResult._sum.quantite || 0;
    const besoinNet = Math.max(0, data.besoinBrut - stockDispo);

    await prisma.besoinFourniture.create({
      data: {
        articleId: data.articleId,
        besoinBrut: data.besoinBrut,
        stockDisponible: stockDispo,
        besoinNet,
        statut: besoinNet > 0 ? "EN_ATTENTE" : "COUVERT",
        manuel: true,
        notes: data.notes || null,
      },
    });

    revalidatePath("/besoins");
    return { success: true };
  } catch (error) {
    console.error("Erreur besoin manuel:", error);
    return { success: false, error: "Erreur." };
  }
}
