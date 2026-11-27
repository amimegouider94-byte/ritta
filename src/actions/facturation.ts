"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { genererNumero } from "@/lib/numerotation";
import { checkActionPermission } from "@/lib/permissions";

export async function getFactures(params?: {
  search?: string;
  statut?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("facturation", "read");
  if (!authCheck.allowed) {
    return { factures: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };
  if (params?.statut && params.statut !== "TOUS") where.statut = params.statut;
  if (params?.search) {
    where.OR = [
      { numero: { contains: params.search, mode: "insensitive" } },
      { client: { nom: { contains: params.search, mode: "insensitive" } } },
    ];
  }

  const [factures, total] = await Promise.all([
    prisma.factureClient.findMany({
      where,
      include: {
        client: { select: { nom: true, prenom: true } },
        _count: { select: { lignes: true, paiements: true } },
      },
      orderBy: { dateEmission: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.factureClient.count({ where }),
  ]);

  return { factures, total, page, pageSize };
}

export async function getFacture(id: string) {
  const authCheck = await checkActionPermission("facturation", "read");
  if (!authCheck.allowed) return null;

  return prisma.factureClient.findFirst({
    where: { id, deletedAt: null },
    include: {
      client: true,
      commande: true,
      lignes: true,
      paiements: { orderBy: { dateReglement: "desc" } },
      avoirs: true,
    },
  });
}

export async function createFacture(data: {
  clientId: string;
  commandeId?: string;
  type?: string;
  dateEcheance?: string;
  notes?: string;
  timbreActif?: boolean;
  lignes: { designation: string; quantite: number; prixUnitHtMillimes: number; tvaPct?: number }[];
}) {
  const authCheck = await checkActionPermission("facturation", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    let seqType: "FA" | "DV" | "AV" = "FA";
    if (data.type === "DEVIS") seqType = "DV";
    else if (data.type === "AVOIR") seqType = "AV";

    const numero = await genererNumero(seqType);
    let totalHt = 0;
    let totalTva = 0;

    const lignesData = data.lignes.map((l) => {
      const lineHt = Math.round(l.quantite * l.prixUnitHtMillimes);
      const lineTva = Math.round(lineHt * (l.tvaPct ?? 19) / 100);
      totalHt += lineHt;
      totalTva += lineTva;
      return {
        designation: l.designation,
        quantite: l.quantite,
        prixUnitHtMillimes: l.prixUnitHtMillimes,
        tvaPct: l.tvaPct ?? 19,
        totalHtMillimes: lineHt,
        totalTtcMillimes: lineHt + lineTva,
      };
    });

    // Get société settings for timbre and RAS
    const societe = await prisma.societe.findFirst();
    const timbre = (data.timbreActif !== false && societe?.timbreActif && data.type !== "DEVIS") ? (societe?.timbreFiscal ?? 1000) : 0;
    const totalTtc = totalHt + totalTva + timbre;

    // Calcul de la Retenue à la Source (RAS)
    let rasPct = 0;
    let rasMillimes = 0;
    const rasSeuil = societe?.rasSeuilMillimes ?? 1000000;
    if (societe?.rasActif && totalTtc >= rasSeuil && data.type !== "DEVIS" && data.type !== "AVOIR") {
      rasPct = societe.rasDefaut ?? 0;
      rasMillimes = Math.round((totalTtc * rasPct) / 100);
    }
    const netAPayer = totalTtc - rasMillimes;

    const facture = await prisma.factureClient.create({
      data: {
        numero,
        type: (data.type || "FACTURE") as "FACTURE" | "FACTURE_ACOMPTE" | "AVOIR" | "BON_LIVRAISON" | "DEVIS",
        clientId: data.clientId,
        commandeId: data.commandeId || null,
        dateEcheance: data.dateEcheance ? new Date(data.dateEcheance) : null,
        notes: data.notes || null,
        totalHtMillimes: totalHt,
        tvaMillimes: totalTva,
        timbreMillimes: timbre,
        rasMillimes,
        totalTtcMillimes: totalTtc,
        netAPayerMillimes: netAPayer,
        lignes: { create: lignesData },
      },
    });

    revalidatePath("/facturation");
    return { success: true, id: facture.id };
  } catch (error) {
    console.error("Erreur création facture:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function addPaiement(data: {
  factureId: string;
  montantMillimes: number;
  mode: string;
  reference?: string;
  notes?: string;
}) {
  const authCheck = await checkActionPermission("facturation", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.paiement.create({
      data: {
        factureId: data.factureId,
        montantMillimes: data.montantMillimes,
        mode: data.mode as "ESPECES" | "CHEQUE" | "VIREMENT" | "EFFET" | "AUTRE",
        reference: data.reference || null,
        notes: data.notes || null,
      },
    });

    // Update facture totalPayeMillimes
    const paiements = await prisma.paiement.aggregate({
      where: { factureId: data.factureId },
      _sum: { montantMillimes: true },
    });
    const totalPaye = paiements._sum.montantMillimes || 0;

    const facture = await prisma.factureClient.findUnique({ where: { id: data.factureId } });
    const newStatut = totalPaye >= (facture?.netAPayerMillimes || 0)
      ? "PAYEE"
      : totalPaye > 0
        ? "PARTIELLEMENT_PAYEE"
        : "ENVOYEE";

    await prisma.factureClient.update({
      where: { id: data.factureId },
      data: { totalPayeMillimes: totalPaye, statut: newStatut },
    });

    revalidatePath("/facturation");
    return { success: true };
  } catch (error) {
    console.error("Erreur paiement:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function updateStatutFacture(id: string, statut: string) {
  const authCheck = await checkActionPermission("facturation", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.factureClient.update({
      where: { id },
      data: { statut: statut as "BROUILLON" | "ENVOYEE" | "PARTIELLEMENT_PAYEE" | "PAYEE" | "EN_RETARD" | "ANNULEE" },
    });
    revalidatePath("/facturation");
    return { success: true };
  } catch (error) {
    console.error("Erreur facture:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function deleteFacture(id: string) {
  const authCheck = await checkActionPermission("facturation", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.factureClient.update({ where: { id }, data: { deletedAt: new Date() } });
    revalidatePath("/facturation");
    return { success: true };
  } catch (error) {
    console.error("Erreur:", error);
    return { success: false, error: "Erreur." };
  }
}
