"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { genererNumero } from "@/lib/numerotation";
import { checkActionPermission } from "@/lib/permissions";
import { createCommandeSchema, updateCommandeSchema } from "@/lib/validations/commande";

// ── Helpers ───────────────────────────────────────
/** Lire le taux de TVA par défaut depuis Societe (D-001 : entier %) */
async function getTvaDefaut(): Promise<number> {
  const societe = await prisma.societe.findFirst({ select: { tvaDefaut: true } });
  return societe?.tvaDefaut ?? 19;
}

/** Calculer les totaux en millimes entiers à partir des lignes validées */
type LigneInput = {
  description: string;
  modeleId?: string | null;
  taille?: string | null;
  quantite: number;
  prixUnitaireHtMillimes: number;
  remisePct?: number;
};

function calculerTotaux(lignes: LigneInput[], tvaPct: number) {
  let totalHtMillimes = 0;
  const lignesCalculees = lignes.map((l) => {
    const remise = l.remisePct ?? 0;
    const lineHt = Math.round(l.quantite * l.prixUnitaireHtMillimes * (1 - remise / 100));
    totalHtMillimes += lineHt;
    return { ...l, totalHtMillimes: lineHt };
  });

  const tvaMillimes = Math.round(totalHtMillimes * tvaPct / 100);
  const totalTtcMillimes = totalHtMillimes + tvaMillimes;

  return { lignesCalculees, totalHtMillimes, tvaMillimes, totalTtcMillimes, tvaPct };
}

// ── Lister les commandes ──────────────────────────
export async function getCommandes(params?: {
  search?: string;
  statut?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("commandes", "read");
  if (!authCheck.allowed) {
    return { commandes: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };

  if (params?.statut && params.statut !== "TOUS") where.statut = params.statut;
  if (params?.type && params.type !== "TOUS") where.type = params.type;
  if (params?.search) {
    where.OR = [
      { numero: { contains: params.search, mode: "insensitive" } },
      { client: { nom: { contains: params.search, mode: "insensitive" } } },
    ];
  }

  const [commandes, total] = await Promise.all([
    prisma.commande.findMany({
      where,
      include: {
        client: { select: { id: true, nom: true, prenom: true } },
        _count: { select: { lignes: true, ordresFabrication: true, factures: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.commande.count({ where }),
  ]);

  return { commandes, total, page, pageSize };
}

// ── Détail d'une commande ──────────────────────────
export async function getCommande(id: string) {
  const authCheck = await checkActionPermission("commandes", "read");
  if (!authCheck.allowed) return null;

  return prisma.commande.findFirst({
    where: { id, deletedAt: null },
    include: {
      client: { select: { id: true, nom: true, prenom: true, telephone: true } },
      lignes: {
        include: { modele: { select: { id: true, nom: true } } },
        orderBy: { createdAt: "asc" },
      },
      ordresFabrication: {
        where: { deletedAt: null },
        include: {
          etapes: { orderBy: { type: "asc" } },
        },
        orderBy: { createdAt: "desc" },
      },
      factures: {
        where: { deletedAt: null },
        select: {
          id: true,
          numero: true,
          type: true,
          statut: true,
          totalTtcMillimes: true,
          netAPayerMillimes: true,
          totalPayeMillimes: true,
          dateEmission: true,
        },
        orderBy: { dateEmission: "desc" },
      },
    },
  });
}

// ── Créer une commande ────────────────────────────
export async function createCommande(data: {
  clientId: string;
  type: string;
  dateLivraisonPrev?: string | null;
  notes?: string | null;
  lignes: {
    description: string;
    modeleId?: string | null;
    taille?: string | null;
    quantite: number;
    prixUnitaireHtMillimes: number;
    remisePct?: number;
  }[];
}) {
  const authCheck = await checkActionPermission("commandes", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const parsed = createCommandeSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données invalides." };
  }

  const validData = parsed.data;

  try {
    const [tvaPct, numero] = await Promise.all([getTvaDefaut(), genererNumero("CMD")]);
    const { lignesCalculees, totalHtMillimes, tvaMillimes, totalTtcMillimes } = calculerTotaux(
      validData.lignes,
      tvaPct
    );

    const commande = await prisma.commande.create({
      data: {
        numero,
        clientId: validData.clientId,
        type: validData.type,
        dateLivraisonPrev: validData.dateLivraisonPrev ? new Date(validData.dateLivraisonPrev) : null,
        notes: validData.notes || null,
        totalHtMillimes,
        tvaMillimes,
        totalTtcMillimes,
        lignes: {
          create: lignesCalculees.map((l) => ({
            description: l.description,
            modeleId: l.modeleId || null,
            taille: l.taille || null,
            quantite: l.quantite,
            prixUnitaireHt: l.prixUnitaireHtMillimes,
            remisePct: l.remisePct ?? 0,
            tvaPct,
            totalHtMillimes: l.totalHtMillimes,
          })),
        },
      },
    });

    revalidatePath("/commandes");
    return { success: true, id: commande.id };
  } catch (error) {
    console.error("Erreur création commande:", error);
    return { success: false, error: "Erreur lors de la création." };
  }
}

// ── Modifier une commande (nouvelles lignes remplacent les anciennes) ──
export async function updateCommande(
  id: string,
  data: {
    clientId?: string;
    type?: string;
    dateLivraisonPrev?: string | null;
    notes?: string | null;
    lignes?: {
      description: string;
      modeleId?: string | null;
      taille?: string | null;
      quantite: number;
      prixUnitaireHtMillimes: number;
      remisePct?: number;
    }[];
  }
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("commandes", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const parsed = updateCommandeSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données invalides." };
  }

  const validData = parsed.data;

  try {
    const updatePayload: Record<string, unknown> = {};
    if (validData.clientId !== undefined) updatePayload.clientId = validData.clientId;
    if (validData.type !== undefined) updatePayload.type = validData.type;
    if (validData.dateLivraisonPrev !== undefined) {
      updatePayload.dateLivraisonPrev = validData.dateLivraisonPrev
        ? new Date(validData.dateLivraisonPrev)
        : null;
    }
    if (validData.notes !== undefined) updatePayload.notes = validData.notes || null;

    // Si des lignes sont fournies, recalculer les totaux et remplacer toutes les lignes
    if (validData.lignes && validData.lignes.length > 0) {
      const tvaPct = await getTvaDefaut();
      const { lignesCalculees, totalHtMillimes, tvaMillimes, totalTtcMillimes } = calculerTotaux(
        validData.lignes,
        tvaPct
      );

      updatePayload.totalHtMillimes = totalHtMillimes;
      updatePayload.tvaMillimes = tvaMillimes;
      updatePayload.totalTtcMillimes = totalTtcMillimes;

      // Supprimer les anciennes lignes puis créer les nouvelles dans une transaction
      await prisma.$transaction([
        prisma.ligneCommande.deleteMany({ where: { commandeId: id } }),
        prisma.commande.update({
          where: { id },
          data: {
            ...updatePayload,
            lignes: {
              create: lignesCalculees.map((l) => ({
                description: l.description,
                modeleId: l.modeleId || null,
                taille: l.taille || null,
                quantite: l.quantite,
                prixUnitaireHt: l.prixUnitaireHtMillimes,
                remisePct: l.remisePct ?? 0,
                tvaPct,
                totalHtMillimes: l.totalHtMillimes,
              })),
            },
          },
        }),
      ]);
    } else {
      await prisma.commande.update({ where: { id }, data: updatePayload });
    }

    revalidatePath("/commandes");
    revalidatePath(`/commandes/${id}`);
    return { success: true };
  } catch (error) {
    console.error("Erreur modification commande:", error);
    return { success: false, error: "Erreur lors de la modification." };
  }
}

// ── Modifier le statut ───────────────────────────
export async function updateStatutCommande(id: string, statut: string) {
  const authCheck = await checkActionPermission("commandes", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const STATUTS_VALIDES = ["BROUILLON", "CONFIRMEE", "EN_PRODUCTION", "PRETE", "LIVREE", "ANNULEE"] as const;
  if (!STATUTS_VALIDES.includes(statut as (typeof STATUTS_VALIDES)[number])) {
    return { success: false, error: `Statut inconnu : ${statut}` };
  }

  try {
    await prisma.commande.update({
      where: { id },
      data: { statut: statut as (typeof STATUTS_VALIDES)[number] },
    });
    revalidatePath("/commandes");
    revalidatePath(`/commandes/${id}`);
    return { success: true };
  } catch (error) {
    console.error("Erreur MAJ statut:", error);
    return { success: false, error: "Erreur lors de la mise à jour." };
  }
}

// ── Créer un OF depuis une commande (anti-doublon) ──
export async function creerOFDepuisCommande(data: {
  commandeId: string;
  modeleNom: string;
  quantite: number;
  taille?: string | null;
  dateDebutPrev?: string | null;
  dateFinPrev?: string | null;
  notes?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const authCheck = await checkActionPermission("production", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  if (!data.commandeId || !data.modeleNom || !data.quantite || data.quantite < 1) {
    return { success: false, error: "Modèle et quantité requis pour créer un OF." };
  }

  try {
    const numero = await genererNumero("OF");
    const etapesTypes = ["COUPE", "MONTAGE", "FINITION", "REPASSAGE", "CONTROLE_QUALITE", "EMBALLAGE"] as const;

    const of = await prisma.ordreFabrication.create({
      data: {
        numero,
        commandeId: data.commandeId,
        modeleNom: data.modeleNom,
        quantite: data.quantite,
        taille: data.taille || null,
        dateDebutPrev: data.dateDebutPrev ? new Date(data.dateDebutPrev) : null,
        dateFinPrev: data.dateFinPrev ? new Date(data.dateFinPrev) : null,
        notes: data.notes || null,
        etapes: { create: etapesTypes.map((type) => ({ type })) },
      },
    });

    // Passer la commande en EN_PRODUCTION si elle est CONFIRMEE
    await prisma.commande.updateMany({
      where: { id: data.commandeId, statut: "CONFIRMEE" },
      data: { statut: "EN_PRODUCTION" },
    });

    revalidatePath("/commandes");
    revalidatePath(`/commandes/${data.commandeId}`);
    revalidatePath("/production");
    return { success: true, id: of.id };
  } catch (error) {
    console.error("Erreur création OF:", error);
    return { success: false, error: "Erreur lors de la création de l'OF." };
  }
}

// ── Générer une facture depuis une commande (anti-doublon) ──
export async function genererFactureDepuisCommande(
  commandeId: string
): Promise<{ success: boolean; id?: string; error?: string; existing?: boolean }> {
  const authCheck = await checkActionPermission("facturation", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    // Charger la commande avec ses lignes et ses factures existantes
    const commande = await prisma.commande.findFirst({
      where: { id: commandeId, deletedAt: null },
      include: {
        lignes: true,
        factures: { where: { deletedAt: null, type: "FACTURE" } },
      },
    });

    if (!commande) return { success: false, error: "Commande introuvable." };

    // Anti-doublon : refuser si une facture de type FACTURE existe déjà pour cette commande
    if (commande.factures.length > 0) {
      return {
        success: false,
        error: `Une facture existe déjà pour cette commande : ${commande.factures[0].numero}`,
        existing: true,
      };
    }

    if (commande.lignes.length === 0) {
      return { success: false, error: "La commande ne contient aucune ligne." };
    }

    // Paramètres societe (timbre, tva)
    const societe = await prisma.societe.findFirst();
    const timbre = societe?.timbreActif ? (societe?.timbreFiscal ?? 1000) : 0;

    // Recalculer à partir des lignes existantes de la commande
    let totalHtMillimes = 0;
    let totalTvaMillimes = 0;
    const lignesFacture = commande.lignes.map((l) => {
      const ht = l.totalHtMillimes;
      const tva = Math.round(ht * l.tvaPct / 100);
      totalHtMillimes += ht;
      totalTvaMillimes += tva;
      return {
        designation: l.description,
        quantite: l.quantite,
        prixUnitHtMillimes: l.prixUnitaireHt,
        tvaPct: l.tvaPct,
        totalHtMillimes: ht,
        totalTtcMillimes: ht + tva,
      };
    });

    const totalTtcMillimes = totalHtMillimes + totalTvaMillimes + timbre;
    const numero = await genererNumero("FA");

    const facture = await prisma.factureClient.create({
      data: {
        numero,
        type: "FACTURE",
        clientId: commande.clientId,
        commandeId: commandeId,
        totalHtMillimes,
        tvaMillimes: totalTvaMillimes,
        timbreMillimes: timbre,
        totalTtcMillimes,
        netAPayerMillimes: totalTtcMillimes,
        lignes: { create: lignesFacture },
      },
    });

    revalidatePath("/commandes");
    revalidatePath(`/commandes/${commandeId}`);
    revalidatePath("/facturation");
    return { success: true, id: facture.id };
  } catch (error) {
    console.error("Erreur génération facture:", error);
    return { success: false, error: "Erreur lors de la génération de la facture." };
  }
}

// ── Supprimer une commande (logique) ──────────────
export async function deleteCommande(id: string) {
  const authCheck = await checkActionPermission("commandes", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.commande.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/commandes");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression:", error);
    return { success: false, error: "Erreur lors de la suppression." };
  }
}
