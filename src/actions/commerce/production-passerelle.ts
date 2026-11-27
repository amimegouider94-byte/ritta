"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { TypeMouvementProduit } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkActionPermission } from "@/lib/permissions";

const CloturerOFSchema = z.object({
  ofId: z.string().min(1),
  varianteId: z.string().min(1, "Veuillez sélectionner une variante produit fini"),
  quantiteProduite: z.number().int().positive("La quantité produite doit être positive"),
});

export async function getVariantesProduitsFinis() {
  const authCheck = await checkActionPermission("catalogue", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error, data: [] };
  }

  const variantes = await prisma.varianteProduit.findMany({
    where: { deletedAt: null, produitFini: { deletedAt: null, actif: true } },
    include: {
      produitFini: {
        select: { id: true, reference: true, nom: true, prixVenteTtc: true },
      },
    },
    orderBy: [{ produitFini: { nom: "asc" } }, { couleur: "asc" }, { taille: "asc" }],
  });

  const ids = variantes.map((v) => v.id);
  const sums = ids.length
    ? await prisma.mouvementStockProduit.groupBy({
        by: ["varianteId"],
        where: { varianteId: { in: ids } },
        _sum: { quantite: true },
      })
    : [];
  const stockMap = new Map(sums.map((s) => [s.varianteId, s._sum.quantite ?? 0]));

  return {
    success: true as const,
    data: variantes.map((v) => ({
      id: v.id,
      sku: v.sku,
      taille: v.taille,
      couleur: v.couleur,
      depot: v.depot,
      produitFini: v.produitFini,
      stockDisponible: stockMap.get(v.id) ?? 0,
    })),
  };
}

export async function cloturerOFEtCrediterStock(
  input: z.infer<typeof CloturerOFSchema>
) {
  const authCheck = await checkActionPermission("production", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = CloturerOFSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  const { ofId, varianteId, quantiteProduite } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const of = await tx.ordreFabrication.findFirst({
        where: { id: ofId, deletedAt: null },
      });
      if (!of) throw new Error("Ordre de fabrication introuvable");

      const dejaCredite = await tx.mouvementStockProduit.findFirst({
        where: {
          referenceDoc: of.numero,
          type: TypeMouvementProduit.ENTREE_PRODUCTION,
        },
      });
      if (dejaCredite) {
        throw new Error(`L'OF ${of.numero} a déjà été crédité en stock.`);
      }

      const variante = await tx.varianteProduit.findFirst({
        where: { id: varianteId, deletedAt: null },
        include: { produitFini: true },
      });
      if (!variante) throw new Error("Variante produit fini introuvable");

      const agg = await tx.mouvementStockProduit.aggregate({
        where: { varianteId },
        _sum: { quantite: true },
      });
      const stockAvant = agg._sum.quantite ?? 0;

      const coutUnitaireRevient =
        of.coutMatieresReel > 0
          ? Math.round(of.coutMatieresReel / quantiteProduite) +
            variante.produitFini.coutMoFixeMillimes +
            variante.produitFini.fraisAccessoires
          : variante.produitFini.coutRevientEstime;

      const mouvement = await tx.mouvementStockProduit.create({
        data: {
          varianteId,
          type: TypeMouvementProduit.ENTREE_PRODUCTION,
          quantite: quantiteProduite,
          quantiteAvant: stockAvant,
          coutUnitaireRevient,
          referenceDoc: of.numero,
          motif: `Entrée production suite clôture ${of.numero}`,
          userId: authCheck.session.user.id,
        },
      });

      await tx.ordreFabrication.update({
        where: { id: ofId },
        data: {
          statut: "TERMINE",
          dateFinReel: of.dateFinReel ?? new Date(),
          varianteProduitId: varianteId,
        },
      });

      return { mouvement, stockApres: stockAvant + quantiteProduite };
    });

    revalidatePath("/production");
    revalidatePath("/commerce/catalogue");
    revalidatePath("/commerce");
    return { success: true as const, data: result };
  } catch (err: any) {
    return {
      success: false as const,
      error: err?.message || "Erreur lors de la clôture de l'OF",
    };
  }
}
