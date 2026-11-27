"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  CanalVente,
  StatutVente,
  StatutLivraison,
  StatutCodReversement,
  TypeMouvementProduit,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkActionPermission, type RoleName } from "@/lib/permissions";

function canViewCosts(role: RoleName): boolean {
  return role === "PROPRIETAIRE" || role === "COMPTABLE";
}

const LigneVenteInputSchema = z.object({
  varianteId: z.string().min(1),
  quantite: z.number().int().positive("Quantité positive requise"),
  prixUnitaireVente: z.number().int().min(0),
  remiseLignePct: z.number().min(0).max(100).default(0),
});

const CreateVenteSchema = z.object({
  canal: z.nativeEnum(CanalVente).default(CanalVente.BOUTIQUE_ATELIER),
  clientId: z.string().optional().nullable(),
  nomContactDirect: z.string().trim().max(150).optional().nullable(),
  handleSocial: z.string().trim().max(120).optional().nullable(),
  telephoneContact: z.string().trim().max(40).optional().nullable(),
  adresseLivraison: z.string().trim().max(300).optional().nullable(),
  villeLivraison: z.string().trim().max(80).optional().nullable(),
  transporteur: z.string().trim().max(80).optional().nullable(),
  remiseMillimes: z.number().int().min(0).default(0),
  fraisLivraisonClient: z.number().int().min(0).default(0),
  coutLivraisonReel: z.number().int().min(0).default(0),
  commissionPlateforme: z.number().int().min(0).default(0),
  estLivraison: z.boolean().default(false),
  estCod: z.boolean().default(false),
  notes: z.string().trim().max(1000).optional().nullable(),
  lignes: z.array(LigneVenteInputSchema).min(1, "Ajoutez au moins un article"),
});

const UpdateLivraisonSchema = z.object({
  transporteur: z.string().trim().max(80).optional().nullable(),
  numeroSuiviColis: z.string().trim().max(120).optional().nullable(),
  statutLivraison: z.nativeEnum(StatutLivraison),
  coutLivraisonReel: z.number().int().min(0).optional(),
  adresseLivraison: z.string().trim().max(300).optional().nullable(),
  villeLivraison: z.string().trim().max(80).optional().nullable(),
});

const MarquerCodReverseSchema = z.object({
  montantNetReverseCod: z.number().int().min(0),
  referenceBordereauCod: z.string().trim().min(1, "Référence bordereau requise").max(120),
  dateReversementCod: z.string().optional(),
});

const MarquerColisRefuseSchema = z.object({
  fraisRetourPerdus: z.number().int().min(0).default(0),
  motif: z.string().trim().max(300).optional(),
});

function sanitizeVenteForRole(vente: any, showCosts: boolean) {
  if (showCosts) return vente;
  return {
    ...vente,
    coutRevientArticles: undefined,
    coutLivraisonReel: undefined,
    commissionPlateforme: undefined,
    beneficeNetReel: undefined,
    lignes: vente.lignes?.map((l: any) => ({
      ...l,
      coutUnitaireRevient: undefined,
      margeLigne: undefined,
    })),
  };
}

export async function getVentes(filters?: {
  search?: string;
  canal?: string;
  statut?: string;
  statutCod?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("ventes", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error, data: [], total: 0, canViewCosts: false };
  }

  const showCosts = canViewCosts(authCheck.session.user.role);
  const page = filters?.page ?? 1;
  const pageSize = filters?.pageSize ?? 25;

  const where: any = { deletedAt: null };
  if (filters?.canal && filters.canal !== "ALL") where.canal = filters.canal;
  if (filters?.statut && filters.statut !== "ALL") where.statut = filters.statut;
  if (filters?.statutCod && filters.statutCod !== "ALL") where.statutCod = filters.statutCod;
  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { numero: { contains: q, mode: "insensitive" } },
      { nomContactDirect: { contains: q, mode: "insensitive" } },
      { handleSocial: { contains: q, mode: "insensitive" } },
      { telephoneContact: { contains: q, mode: "insensitive" } },
      { numeroSuiviColis: { contains: q, mode: "insensitive" } },
      { client: { nom: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [ventes, total] = await Promise.all([
    prisma.vente.findMany({
      where,
      include: {
        client: { select: { id: true, nom: true, telephone: true } },
        user: { select: { id: true, name: true } },
        _count: { select: { lignes: true, retours: true } },
      },
      orderBy: { dateVente: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.vente.count({ where }),
  ]);

  return {
    success: true as const,
    data: ventes.map((v) => sanitizeVenteForRole(v, showCosts)),
    total,
    canViewCosts: showCosts,
  };
}

export async function getVente(id: string) {
  const authCheck = await checkActionPermission("ventes", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const showCosts = canViewCosts(authCheck.session.user.role);

  const vente = await prisma.vente.findFirst({
    where: { id, deletedAt: null },
    include: {
      client: true,
      user: { select: { id: true, name: true, email: true } },
      lignes: {
        include: {
          variante: {
            include: {
              produitFini: { select: { id: true, reference: true, nom: true } },
            },
          },
        },
      },
      retours: {
        where: { deletedAt: null },
        orderBy: { dateRetour: "desc" },
      },
    },
  });

  if (!vente) {
    return { success: false as const, error: "Vente introuvable" };
  }

  return {
    success: true as const,
    data: sanitizeVenteForRole(vente, showCosts),
    canViewCosts: showCosts,
  };
}

export async function createVente(input: z.infer<typeof CreateVenteSchema>) {
  const authCheck = await checkActionPermission("ventes", "create");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = CreateVenteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  const d = parsed.data;
  if (!d.clientId && !d.nomContactDirect?.trim() && d.canal !== CanalVente.BOUTIQUE_ATELIER) {
    return {
      success: false as const,
      error: "Veuillez sélectionner un client ou saisir un nom de contact direct.",
    };
  }

  try {
    const vente = await prisma.$transaction(async (tx) => {
      const annee = new Date().getFullYear();
      const seq = await tx.sequence.upsert({
        where: { type_annee: { type: "VTE", annee } },
        update: { dernier: { increment: 1 } },
        create: { type: "VTE", annee, dernier: 1 },
      });
      const numero = `VTE-${annee}-${String(seq.dernier).padStart(4, "0")}`;

      let totalArticlesBrut = 0;
      let totalLignesNet = 0;
      let coutRevientArticles = 0;

      const lignesData: Array<{
        varianteId: string;
        quantite: number;
        prixUnitaireVente: number;
        coutUnitaireRevient: number;
        remiseLignePct: number;
        totalLigneNet: number;
        margeLigne: number;
      }> = [];

      for (const l of d.lignes) {
        const variante = await tx.varianteProduit.findFirst({
          where: { id: l.varianteId, deletedAt: null },
          include: { produitFini: true },
        });
        if (!variante) {
          throw new Error("Variante introuvable ou supprimée");
        }

        const agg = await tx.mouvementStockProduit.aggregate({
          where: { varianteId: l.varianteId },
          _sum: { quantite: true },
        });
        const stockAvant = agg._sum.quantite ?? 0;

        if (stockAvant < l.quantite) {
          throw new Error(
            `Stock insuffisant pour ${variante.produitFini.nom} (${variante.sku}) : disponible ${stockAvant}, demandé ${l.quantite}`
          );
        }

        const brut = l.quantite * l.prixUnitaireVente;
        const net = Math.round(brut * (1 - l.remiseLignePct / 100));
        const coutUnit = variante.produitFini.coutRevientEstime;
        const marge = net - l.quantite * coutUnit;

        totalArticlesBrut += brut;
        totalLignesNet += net;
        coutRevientArticles += l.quantite * coutUnit;

        lignesData.push({
          varianteId: l.varianteId,
          quantite: l.quantite,
          prixUnitaireVente: l.prixUnitaireVente,
          coutUnitaireRevient: coutUnit,
          remiseLignePct: l.remiseLignePct,
          totalLigneNet: net,
          margeLigne: marge,
        });

        await tx.mouvementStockProduit.create({
          data: {
            varianteId: l.varianteId,
            type: TypeMouvementProduit.VENTE,
            quantite: -l.quantite,
            quantiteAvant: stockAvant,
            coutUnitaireRevient: coutUnit,
            referenceDoc: numero,
            motif: `Vente ${d.canal}`,
            userId: authCheck.session.user.id,
          },
        });
      }

      const totalArticlesNet = Math.max(0, totalLignesNet - d.remiseMillimes);
      const montantTotalClient = totalArticlesNet + d.fraisLivraisonClient;
      const beneficeNetReel =
        montantTotalClient -
        coutRevientArticles -
        d.coutLivraisonReel -
        d.commissionPlateforme;

      const statutLivraison = d.estLivraison
        ? StatutLivraison.A_EXPEDIER
        : StatutLivraison.NON_LIVRABLE;
      const statut = d.estLivraison
        ? StatutVente.EN_PREPARATION
        : StatutVente.LIVREE;
      const statutCod = d.estCod
        ? StatutCodReversement.A_ENCAISSER_TRANSPORTEUR
        : StatutCodReversement.NON_APPLICABLE;

      return tx.vente.create({
        data: {
          numero,
          canal: d.canal,
          statut,
          clientId: d.clientId || null,
          nomContactDirect: d.nomContactDirect || null,
          handleSocial: d.handleSocial || null,
          telephoneContact: d.telephoneContact || null,
          totalArticlesBrut,
          remiseMillimes: d.remiseMillimes,
          totalArticlesNet,
          fraisLivraisonClient: d.fraisLivraisonClient,
          montantTotalClient,
          coutRevientArticles,
          coutLivraisonReel: d.coutLivraisonReel,
          commissionPlateforme: d.commissionPlateforme,
          beneficeNetReel,
          transporteur: d.transporteur || null,
          statutLivraison,
          adresseLivraison: d.adresseLivraison || null,
          villeLivraison: d.villeLivraison || null,
          statutCod,
          notes: d.notes || null,
          userId: authCheck.session.user.id,
          lignes: { create: lignesData },
        },
      });
    });

    revalidatePath("/commerce/ventes");
    revalidatePath("/commerce/catalogue");
    revalidatePath("/commerce");
    return { success: true as const, data: vente };
  } catch (err: any) {
    return {
      success: false as const,
      error: err?.message || "Erreur lors de l'enregistrement de la vente",
    };
  }
}

export async function updateStatutVente(id: string, statut: StatutVente) {
  const authCheck = await checkActionPermission("ventes", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const updated = await prisma.vente.update({
    where: { id },
    data: { statut },
  });

  revalidatePath("/commerce/ventes");
  revalidatePath(`/commerce/ventes/${id}`);
  return { success: true as const, data: updated };
}

export async function updateLivraison(
  id: string,
  input: z.infer<typeof UpdateLivraisonSchema>
) {
  const authCheck = await checkActionPermission("ventes", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = UpdateLivraisonSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  const existing = await prisma.vente.findFirst({ where: { id, deletedAt: null } });
  if (!existing) return { success: false as const, error: "Vente introuvable" };

  const d = parsed.data;
  const coutLivraisonReel = d.coutLivraisonReel ?? existing.coutLivraisonReel;
  const beneficeNetReel =
    existing.montantTotalClient -
    existing.coutRevientArticles -
    coutLivraisonReel -
    existing.commissionPlateforme;

  let nextStatut = existing.statut;
  if (d.statutLivraison === StatutLivraison.EXPEDIE || d.statutLivraison === StatutLivraison.EN_COURS) {
    nextStatut = StatutVente.EXPEDIEE;
  } else if (d.statutLivraison === StatutLivraison.LIVRE) {
    nextStatut = StatutVente.LIVREE;
  }

  const updated = await prisma.vente.update({
    where: { id },
    data: {
      transporteur: d.transporteur ?? existing.transporteur,
      numeroSuiviColis: d.numeroSuiviColis ?? existing.numeroSuiviColis,
      statutLivraison: d.statutLivraison,
      statut: nextStatut,
      coutLivraisonReel,
      beneficeNetReel,
      adresseLivraison: d.adresseLivraison ?? existing.adresseLivraison,
      villeLivraison: d.villeLivraison ?? existing.villeLivraison,
      dateExpedition:
        d.statutLivraison === StatutLivraison.EXPEDIE && !existing.dateExpedition
          ? new Date()
          : existing.dateExpedition,
      dateLivraisonReelle:
        d.statutLivraison === StatutLivraison.LIVRE && !existing.dateLivraisonReelle
          ? new Date()
          : existing.dateLivraisonReelle,
    },
  });

  revalidatePath("/commerce/ventes");
  revalidatePath(`/commerce/ventes/${id}`);
  revalidatePath("/commerce");
  return { success: true as const, data: updated };
}

export async function marquerCodReverse(
  id: string,
  input: z.infer<typeof MarquerCodReverseSchema>
) {
  const authCheck = await checkActionPermission("ventes", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }
  if (!canViewCosts(authCheck.session.user.role)) {
    return {
      success: false as const,
      error: "Seuls le Propriétaire et le Comptable peuvent réconcilier les virements COD.",
    };
  }

  const parsed = MarquerCodReverseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  const updated = await prisma.vente.update({
    where: { id },
    data: {
      statutCod: StatutCodReversement.REVERSE_ENCAISSE,
      montantNetReverseCod: parsed.data.montantNetReverseCod,
      referenceBordereauCod: parsed.data.referenceBordereauCod,
      dateReversementCod: parsed.data.dateReversementCod
        ? new Date(parsed.data.dateReversementCod)
        : new Date(),
    },
  });

  revalidatePath("/commerce/ventes");
  revalidatePath(`/commerce/ventes/${id}`);
  revalidatePath("/commerce");
  return { success: true as const, data: updated };
}

export async function marquerColisRefuse(
  id: string,
  input: z.infer<typeof MarquerColisRefuseSchema>
) {
  const authCheck = await checkActionPermission("ventes", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = MarquerColisRefuseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message || "Données invalides",
    };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const vente = await tx.vente.findFirst({
        where: { id, deletedAt: null },
        include: { lignes: true },
      });
      if (!vente) throw new Error("Vente introuvable");
      if (vente.statutLivraison === StatutLivraison.RETOURNE_REFUSE) {
        throw new Error("Ce colis est déjà marqué comme refusé/retourné.");
      }

      for (const l of vente.lignes) {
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
            coutUnitaireRevient: l.coutUnitaireRevient,
            referenceDoc: vente.numero,
            motif: parsed.data.motif || "Colis refusé / NPAI — réintégration stock",
            userId: authCheck.session.user.id,
          },
        });
      }

      const fraisTotauxPerdus =
        vente.coutLivraisonReel + parsed.data.fraisRetourPerdus;

      return tx.vente.update({
        where: { id },
        data: {
          statutLivraison: StatutLivraison.RETOURNE_REFUSE,
          statutCod: StatutCodReversement.PERDU_COLIS_REFUSE,
          coutLivraisonReel: fraisTotauxPerdus,
          beneficeNetReel: -fraisTotauxPerdus,
        },
      });
    });

    revalidatePath("/commerce/ventes");
    revalidatePath(`/commerce/ventes/${id}`);
    revalidatePath("/commerce/catalogue");
    revalidatePath("/commerce");
    return { success: true as const, data: updated };
  } catch (err: any) {
    return {
      success: false as const,
      error: err?.message || "Erreur lors du traitement du colis refusé",
    };
  }
}

export async function deleteVente(id: string) {
  const authCheck = await checkActionPermission("ventes", "delete");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  await prisma.vente.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/commerce/ventes");
  revalidatePath("/commerce");
  return { success: true as const };
}
