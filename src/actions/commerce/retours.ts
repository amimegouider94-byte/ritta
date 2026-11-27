"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  TypeRetourCommerce,
  DestinationPieceRetour,
  TypeMouvementProduit,
  StatutLivraison,
  StatutCodReversement,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkActionPermission } from "@/lib/permissions";

const LigneRetourInputSchema = z.object({
  varianteId: z.string().min(1),
  quantite: z.number().int().positive("Quantité positive requise"),
  destination: z.nativeEnum(DestinationPieceRetour).default(DestinationPieceRetour.REMIS_EN_STOCK),
  observation: z.string().trim().max(300).optional().nullable(),
});

const CreateRetourSchema = z.object({
  venteId: z.string().min(1, "Vente requise"),
  typeRetour: z.nativeEnum(TypeRetourCommerce).default(TypeRetourCommerce.ECHANGE_TAILLE),
  motifDetaille: z.string().trim().max(500).optional().nullable(),
  montantRembourse: z.number().int().min(0).default(0),
  fraisRetourPerdus: z.number().int().min(0).default(0),
  varianteEchangeId: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  lignes: z.array(LigneRetourInputSchema).min(1, "Sélectionnez au moins un article"),
});

export async function getRetours(filters?: {
  search?: string;
  typeRetour?: string;
}) {
  const authCheck = await checkActionPermission("retours", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error, data: [] };
  }

  const where: any = { deletedAt: null };
  if (filters?.typeRetour && filters.typeRetour !== "ALL") {
    where.typeRetour = filters.typeRetour;
  }
  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { numero: { contains: q, mode: "insensitive" } },
      { motifDetaille: { contains: q, mode: "insensitive" } },
      { vente: { numero: { contains: q, mode: "insensitive" } } },
      { vente: { nomContactDirect: { contains: q, mode: "insensitive" } } },
    ];
  }

  const retours = await prisma.retourCommerce.findMany({
    where,
    include: {
      vente: {
        select: {
          id: true,
          numero: true,
          nomContactDirect: true,
          client: { select: { nom: true } },
        },
      },
      varianteEchange: {
        select: {
          id: true,
          sku: true,
          taille: true,
          couleur: true,
          produitFini: { select: { nom: true } },
        },
      },
      user: { select: { name: true } },
      lignes: {
        include: {
          variante: {
            select: {
              sku: true,
              taille: true,
              couleur: true,
              produitFini: { select: { nom: true } },
            },
          },
        },
      },
    },
    orderBy: { dateRetour: "desc" },
  });

  return { success: true as const, data: retours };
}

export async function getRetour(id: string) {
  const authCheck = await checkActionPermission("retours", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const retour = await prisma.retourCommerce.findFirst({
    where: { id, deletedAt: null },
    include: {
      vente: {
        include: { client: { select: { id: true, nom: true, telephone: true } } },
      },
      varianteEchange: {
        include: { produitFini: { select: { nom: true, reference: true } } },
      },
      user: { select: { name: true } },
      lignes: {
        include: {
          variante: {
            include: { produitFini: { select: { nom: true, reference: true } } },
          },
        },
      },
    },
  });

  if (!retour) {
    return { success: false as const, error: "Retour introuvable" };
  }

  return { success: true as const, data: retour };
}

export async function createRetour(input: z.infer<typeof CreateRetourSchema>) {
  const authCheck = await checkActionPermission("retours", "create");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = CreateRetourSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  const d = parsed.data;

  try {
    const retour = await prisma.$transaction(async (tx) => {
      const vente = await tx.vente.findFirst({
        where: { id: d.venteId, deletedAt: null },
      });
      if (!vente) throw new Error("Vente introuvable");

      const annee = new Date().getFullYear();
      const seq = await tx.sequence.upsert({
        where: { type_annee: { type: "RET", annee } },
        update: { dernier: { increment: 1 } },
        create: { type: "RET", annee, dernier: 1 },
      });
      const numero = `RET-${annee}-${String(seq.dernier).padStart(4, "0")}`;

      let totalQteRetourne = 0;

      for (const l of d.lignes) {
        totalQteRetourne += l.quantite;
        if (l.destination === DestinationPieceRetour.REMIS_EN_STOCK) {
          const variante = await tx.varianteProduit.findFirst({
            where: { id: l.varianteId, deletedAt: null },
            include: { produitFini: true },
          });
          if (!variante) throw new Error("Variante retournée introuvable");

          const agg = await tx.mouvementStockProduit.aggregate({
            where: { varianteId: l.varianteId },
            _sum: { quantite: true },
          });
          const stockAvant = agg._sum.quantite ?? 0;

          await tx.mouvementStockProduit.create({
            data: {
              varianteId: l.varianteId,
              type: TypeMouvementProduit.RETOUR_CLIENT,
              quantite: l.quantite,
              quantiteAvant: stockAvant,
              coutUnitaireRevient: variante.produitFini.coutRevientEstime,
              referenceDoc: numero,
              motif: `Retour ${d.typeRetour} (${vente.numero})`,
              userId: authCheck.session.user.id,
            },
          });
        }
      }

      if (d.typeRetour === TypeRetourCommerce.ECHANGE_TAILLE && d.varianteEchangeId) {
        const varEchange = await tx.varianteProduit.findFirst({
          where: { id: d.varianteEchangeId, deletedAt: null },
          include: { produitFini: true },
        });
        if (!varEchange) throw new Error("Variante d'échange introuvable");

        const aggEch = await tx.mouvementStockProduit.aggregate({
          where: { varianteId: d.varianteEchangeId },
          _sum: { quantite: true },
        });
        const stockAvantEch = aggEch._sum.quantite ?? 0;

        if (stockAvantEch < totalQteRetourne) {
          throw new Error(
            `Stock insuffisant pour la taille d'échange ${varEchange.sku} (dispo: ${stockAvantEch}, demandé: ${totalQteRetourne})`
          );
        }

        await tx.mouvementStockProduit.create({
          data: {
            varianteId: d.varianteEchangeId,
            type: TypeMouvementProduit.ECHANGE_SORTIE,
            quantite: -totalQteRetourne,
            quantiteAvant: stockAvantEch,
            coutUnitaireRevient: varEchange.produitFini.coutRevientEstime,
            referenceDoc: numero,
            motif: `Échange taille sur ${vente.numero}`,
            userId: authCheck.session.user.id,
          },
        });
      }

      if (d.typeRetour === TypeRetourCommerce.COLIS_REFUSE_NPAI) {
        const fraisTotaux = vente.coutLivraisonReel + d.fraisRetourPerdus;
        await tx.vente.update({
          where: { id: vente.id },
          data: {
            statutLivraison: StatutLivraison.RETOURNE_REFUSE,
            statutCod: StatutCodReversement.PERDU_COLIS_REFUSE,
            coutLivraisonReel: fraisTotaux,
            beneficeNetReel: -fraisTotaux,
          },
        });
      } else if (d.fraisRetourPerdus > 0 || d.montantRembourse > 0) {
        await tx.vente.update({
          where: { id: vente.id },
          data: {
            beneficeNetReel:
              vente.beneficeNetReel - d.fraisRetourPerdus - d.montantRembourse,
          },
        });
      }

      return tx.retourCommerce.create({
        data: {
          numero,
          venteId: d.venteId,
          typeRetour: d.typeRetour,
          motifDetaille: d.motifDetaille || null,
          montantRembourse: d.montantRembourse,
          fraisRetourPerdus: d.fraisRetourPerdus,
          varianteEchangeId: d.varianteEchangeId || null,
          notes: d.notes || null,
          userId: authCheck.session.user.id,
          lignes: {
            create: d.lignes.map((l) => ({
              varianteId: l.varianteId,
              quantite: l.quantite,
              destination: l.destination,
              observation: l.observation || null,
            })),
          },
        },
      });
    });

    revalidatePath("/commerce/retours");
    revalidatePath("/commerce/ventes");
    revalidatePath(`/commerce/ventes/${d.venteId}`);
    revalidatePath("/commerce/catalogue");
    revalidatePath("/commerce");
    return { success: true as const, data: retour };
  } catch (err: any) {
    return {
      success: false as const,
      error: err?.message || "Erreur lors de l'enregistrement du retour",
    };
  }
}

export async function deleteRetour(id: string) {
  const authCheck = await checkActionPermission("retours", "delete");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  await prisma.retourCommerce.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/commerce/retours");
  return { success: true as const };
}
