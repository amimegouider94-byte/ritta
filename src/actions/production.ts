"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { genererNumero } from "@/lib/numerotation";
import { checkActionPermission } from "@/lib/permissions";
import { auth } from "@/lib/auth";

// ── Lister les ordres de fabrication ─────────────────────────
export async function getOrdresFabrication(params?: {
  search?: string;
  statut?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("production", "read");
  if (!authCheck.allowed) {
    return { ofs: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };

  if (params?.statut && params.statut !== "TOUS") where.statut = params.statut;
  if (params?.search) {
    where.OR = [
      { numero: { contains: params.search, mode: "insensitive" } },
      { modeleNom: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [ofs, total] = await Promise.all([
    prisma.ordreFabrication.findMany({
      where,
      include: {
        commande: { select: { numero: true, client: { select: { nom: true, prenom: true } } } },
        etapes: { include: { employe: { select: { nom: true, prenom: true } } }, orderBy: { type: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.ordreFabrication.count({ where }),
  ]);

  return { ofs, total, page, pageSize };
}

// ── Créer un OF (depuis la page production) ───────────────────
export async function createOF(data: {
  commandeId?: string | null;
  varianteProduitId?: string | null;
  modeleNom: string;
  quantite: number;
  taille?: string;
  dateDebutPrev?: string;
  dateFinPrev?: string;
  notes?: string;
}) {
  const authCheck = await checkActionPermission("production", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const numero = await genererNumero("OF");

    const etapesTypes = ["COUPE", "MONTAGE", "FINITION", "REPASSAGE", "CONTROLE_QUALITE", "EMBALLAGE"] as const;

    const of = await prisma.ordreFabrication.create({
      data: {
        numero,
        commandeId: data.commandeId || null,
        varianteProduitId: data.varianteProduitId || null,
        modeleNom: data.modeleNom,
        quantite: data.quantite,
        taille: data.taille || null,
        dateDebutPrev: data.dateDebutPrev ? new Date(data.dateDebutPrev) : null,
        dateFinPrev: data.dateFinPrev ? new Date(data.dateFinPrev) : null,
        notes: data.notes || null,
        etapes: {
          create: etapesTypes.map((type) => ({ type })),
        },
      },
    });

    if (data.commandeId) {
      await prisma.commande.update({
        where: { id: data.commandeId },
        data: { statut: "EN_PRODUCTION" },
      });
      revalidatePath("/commandes");
    }

    revalidatePath("/production");
    return { success: true, id: of.id };
  } catch (error) {
    console.error("Erreur création OF:", error);
    return { success: false, error: "Erreur lors de la création." };
  }
}

// ── Supprimer un OF (suppression logique D-003) ───────────────
export async function deleteOF(id: string): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("production", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.ordreFabrication.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/production");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression OF:", error);
    return { success: false, error: "Erreur lors de la suppression de l'OF." };
  }
}

// ── Assigner un ouvrier à une étape ──────────────────────────
export async function assignerOuvrierEtape(
  etapeId: string,
  employeId: string
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("production", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  if (!etapeId || !employeId) {
    return { success: false, error: "Identifiants étape et employé requis." };
  }

  try {
    await prisma.etapeProduction.update({
      where: { id: etapeId },
      data: { employeId },
    });
    revalidatePath("/production");
    return { success: true };
  } catch (error) {
    console.error("Erreur assignation ouvrier:", error);
    return { success: false, error: "Erreur lors de l'assignation de l'ouvrier." };
  }
}

// ── Mettre à jour le statut d'une étape ──────────────────────
export async function updateEtapeStatut(etapeId: string, statut: string, employeId?: string) {
  const authCheck = await checkActionPermission("production", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const now = new Date();
    const updateData: Record<string, unknown> = {
      statut: statut as "EN_ATTENTE" | "EN_COURS" | "TERMINE" | "BLOQUE",
    };

    if (statut === "EN_COURS") updateData.dateDebutReel = now;
    if (statut === "TERMINE") updateData.dateFinReel = now;
    if (employeId) updateData.employeId = employeId;

    await prisma.etapeProduction.update({
      where: { id: etapeId },
      data: updateData,
    });

    // Check if all stages are done → update OF status
    const etape = await prisma.etapeProduction.findUnique({
      where: { id: etapeId },
      include: { of: { include: { etapes: true } } },
    });

    if (etape) {
      const allDone = etape.of.etapes.every((e) =>
        e.id === etapeId ? statut === "TERMINE" : e.statut === "TERMINE"
      );
      if (allDone) {
        await prisma.ordreFabrication.update({
          where: { id: etape.ofId },
          data: { statut: "TERMINE", dateFinReel: now },
        });
      }
    }

    revalidatePath("/production");
    return { success: true };
  } catch (error) {
    console.error("Erreur MAJ étape:", error);
    return { success: false, error: "Erreur lors de la mise à jour." };
  }
}

// ── Valider l'étape COUPE avec déstockage automatique ────────
/**
 * À la validation de l'étape COUPE (statut → TERMINE) :
 * 1. Lit la nomenclature du modèle associé à l'OF (via lignesCommande.modele)
 * 2. Dans une prisma.$transaction :
 *    - Calcule la quantité à couper pour chaque matière
 *    - Vérifie le stock disponible (D-002 : agrégation des mouvements)
 *    - Refuse si stock insuffisant (sauf AJUSTEMENT)
 *    - Crée les MouvementStock de type COUPE_OF
 *    - Met à jour coutMatieresReel de l'OF
 *    - Marque l'étape TERMINE
 */
export async function validerEtapeCoupe(
  etapeId: string
): Promise<{
  success: boolean;
  mouvements?: Array<{ articleId: string; articleNom: string; qte: number }>;
  error?: string;
}> {
  const authCheck = await checkActionPermission("production", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const session = await auth();
  if (!session?.user?.id) return { success: false, error: "Non authentifié." };

  try {
    // Charger l'étape avec l'OF et sa commande/lignes/modèle/nomenclature
    const etape = await prisma.etapeProduction.findUnique({
      where: { id: etapeId },
      include: {
        of: {
          include: {
            commande: {
              include: {
                lignes: {
                  include: {
                    modele: {
                      include: {
                        nomenclature: {
                          include: {
                            article: { select: { id: true, nom: true } },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!etape) return { success: false, error: "Étape introuvable." };
    if (etape.type !== "COUPE") return { success: false, error: "Cette action n'est disponible que pour l'étape COUPE." };
    if (etape.statut === "TERMINE") return { success: false, error: "L'étape COUPE est déjà terminée." };

    const of = etape.of;
    const now = new Date();

    // Collecter la nomenclature de tous les modèles des lignes de commande
    // Regrouper par article pour sommer les besoins
    const besoinsMap = new Map<string, { articleId: string; articleNom: string; qteNecessaire: number; coutUnitaire: number }>();

    if (of.commande?.lignes) {
      for (const ligne of of.commande.lignes) {
        if (!ligne.modele?.nomenclature?.length) continue;
        for (const nomenc of ligne.modele.nomenclature) {
          const qteCoupe = nomenc.quantiteParPiece * (1 + nomenc.chutePct / 100) * of.quantite;
          const existing = besoinsMap.get(nomenc.articleId);
          if (existing) {
            existing.qteNecessaire += qteCoupe;
          } else {
            besoinsMap.set(nomenc.articleId, {
              articleId: nomenc.articleId,
              articleNom: nomenc.article.nom,
              qteNecessaire: qteCoupe,
              coutUnitaire: 0,
            });
          }
        }
      }
    }

    // Si aucune nomenclature → valider sans mouvements de stock
    if (besoinsMap.size === 0) {
      await prisma.etapeProduction.update({
        where: { id: etapeId },
        data: { statut: "TERMINE", dateFinReel: now },
      });
      revalidatePath("/production");
      return { success: true, mouvements: [] };
    }

    // Transaction : vérification du stock puis création des mouvements
    const mouvementsCreés = await prisma.$transaction(async (tx) => {
      const mouvementsInfo: Array<{ articleId: string; articleNom: string; qte: number }> = [];
      let coutTotal = 0;

      for (const besoin of besoinsMap.values()) {
        // Calculer le stock actuel (D-002 : somme des mouvements)
        const agg = await tx.mouvementStock.aggregate({
          where: { articleId: besoin.articleId },
          _sum: { quantite: true },
        });
        const stockActuel = agg._sum.quantite ?? 0;
        const qteNecessaire = Math.round(besoin.qteNecessaire * 1000) / 1000; // arrondi 3 décimales
        const qteCoupe = -qteNecessaire; // sortie = négatif

        if (stockActuel + qteCoupe < 0) {
          throw new Error(
            `Stock insuffisant pour "${besoin.articleNom}" : disponible ${stockActuel}, nécessaire ${qteNecessaire}, solde résultant ${stockActuel + qteCoupe}.`
          );
        }

        // Créer le mouvement COUPE_OF
        await tx.mouvementStock.create({
          data: {
            articleId: besoin.articleId,
            type: "COUPE_OF",
            quantite: qteCoupe,
            quantiteAvant: stockActuel,
            coutUnitaire: besoin.coutUnitaire,
            reference: of.numero,
            motif: `Coupe OF ${of.numero} — ${of.modeleNom} ×${of.quantite}`,
            userId: session.user!.id!,
            ofEtapeId: etapeId,
          },
        });

        coutTotal += Math.round(qteNecessaire * besoin.coutUnitaire);
        mouvementsInfo.push({ articleId: besoin.articleId, articleNom: besoin.articleNom, qte: qteCoupe });
      }

      // Mettre à jour le coût matières réel de l'OF
      await tx.ordreFabrication.update({
        where: { id: of.id },
        data: { coutMatieresReel: { increment: coutTotal } },
      });

      // Marquer l'étape TERMINE
      await tx.etapeProduction.update({
        where: { id: etapeId },
        data: { statut: "TERMINE", dateFinReel: now },
      });

      return mouvementsInfo;
    });

    // Vérifier si toutes les étapes sont terminées
    const etapesOf = await prisma.etapeProduction.findMany({ where: { ofId: of.id } });
    const allDone = etapesOf.every((e) => e.id === etapeId ? true : e.statut === "TERMINE");
    if (allDone) {
      await prisma.ordreFabrication.update({
        where: { id: of.id },
        data: { statut: "TERMINE", dateFinReel: now },
      });
    }

    revalidatePath("/production");
    return { success: true, mouvements: mouvementsCreés };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la validation de la coupe.";
    console.error("Erreur validerEtapeCoupe:", error);
    return { success: false, error: msg };
  }
}

// ── Modifier le statut global d'un OF ────────────────────────
export async function updateOFStatut(id: string, statut: string) {
  const authCheck = await checkActionPermission("production", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const now = new Date();
    const updateData: Record<string, unknown> = { statut };
    if (statut === "TERMINE") updateData.dateFinReel = now;

    await prisma.ordreFabrication.update({ where: { id }, data: updateData });
    revalidatePath("/production");
    return { success: true };
  } catch (error) {
    console.error("Erreur MAJ OF:", error);
    return { success: false, error: "Erreur." };
  }
}
