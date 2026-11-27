"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkActionPermission } from "@/lib/permissions";
import {
  clientSchema,
  updateClientSchema,
  mesureSchema,
} from "@/lib/validations/client";

// ── Types ────────────────────────────────────────
export type ClientListItem = {
  id: string;
  type: string;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  matriculeFiscal: string | null;
  notes: string | null;
  createdAt: Date;
  _count: { commandes: number; factures: number };
};

export type ClientDetail = {
  id: string;
  type: string;
  nom: string;
  prenom: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  matriculeFiscal: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  soldeDuMillimes: number;
  totalFactureMillimes: number;
  totalPayeMillimes: number;
  mesures: {
    id: string;
    dateReleve: Date;
    poitrine: number | null;
    taille: number | null;
    hanches: number | null;
    epaule: number | null;
    longManche: number | null;
    longJambe: number | null;
    entrejambe: number | null;
    cou: number | null;
    poignet: number | null;
    notes: string | null;
  }[];
  commandes: {
    id: string;
    numero: string;
    type: string;
    statut: string;
    totalTtcMillimes: number;
    dateLivraisonPrev: Date | null;
    createdAt: Date;
  }[];
  factures: {
    id: string;
    numero: string;
    statut: string;
    totalTtcMillimes: number;
    netAPayerMillimes: number;
    totalPayeMillimes: number;
    dateEmission: Date;
  }[];
};

// ── Lister les clients ────────────────────────────
export async function getClients(params?: {
  search?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  clients: ClientListItem[];
  total: number;
  page: number;
  pageSize: number;
  error?: string;
}> {
  const authCheck = await checkActionPermission("clients", "read");
  if (!authCheck.allowed) {
    return { clients: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = {
    deletedAt: null,
  };

  if (params?.type && params.type !== "TOUS") {
    where.type = params.type;
  }

  if (params?.search) {
    where.OR = [
      { nom: { contains: params.search, mode: "insensitive" } },
      { prenom: { contains: params.search, mode: "insensitive" } },
      { telephone: { contains: params.search } },
      { email: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [clients, total] = await Promise.all([
    prisma.client.findMany({
      where,
      select: {
        id: true,
        type: true,
        nom: true,
        prenom: true,
        telephone: true,
        email: true,
        adresse: true,
        matriculeFiscal: true,
        notes: true,
        createdAt: true,
        _count: {
          select: {
            commandes: { where: { deletedAt: null } },
            factures: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.client.count({ where }),
  ]);

  return { clients: clients as ClientListItem[], total, page, pageSize };
}

// ── Détail d'un client ────────────────────────────
export async function getClient(id: string): Promise<ClientDetail | null> {
  const authCheck = await checkActionPermission("clients", "read");
  if (!authCheck.allowed) return null;

  const client = await prisma.client.findFirst({
    where: { id, deletedAt: null },
    include: {
      mesures: {
        orderBy: { dateReleve: "desc" },
      },
      commandes: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          numero: true,
          type: true,
          statut: true,
          totalTtcMillimes: true,
          dateLivraisonPrev: true,
          createdAt: true,
        },
      },
      factures: {
        where: { deletedAt: null },
        orderBy: { dateEmission: "desc" },
        select: {
          id: true,
          numero: true,
          statut: true,
          totalTtcMillimes: true,
          netAPayerMillimes: true,
          totalPayeMillimes: true,
          dateEmission: true,
        },
      },
    },
  });

  if (!client) return null;

  // Calcul du solde dû et indicateurs financiers (en millimes entiers, D-001)
  const facturesActives = client.factures.filter((f) => f.statut !== "ANNULEE");
  const totalFactureMillimes = facturesActives.reduce((acc, f) => acc + f.totalTtcMillimes, 0);
  const totalPayeMillimes = facturesActives.reduce((acc, f) => acc + f.totalPayeMillimes, 0);
  const soldeDuMillimes = facturesActives.reduce(
    (acc, f) => acc + Math.max(0, f.netAPayerMillimes - f.totalPayeMillimes),
    0
  );

  return {
    ...client,
    totalFactureMillimes,
    totalPayeMillimes,
    soldeDuMillimes,
  } as ClientDetail;
}

// ── Créer un client ───────────────────────────────
export async function createClient(data: {
  type: string;
  nom: string;
  prenom?: string;
  telephone?: string;
  email?: string;
  adresse?: string;
  matriculeFiscal?: string;
  notes?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const authCheck = await checkActionPermission("clients", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const parsed = clientSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données client invalides." };
  }

  const validData = parsed.data;

  try {
    const client = await prisma.client.create({
      data: {
        type: validData.type,
        nom: validData.nom,
        prenom: validData.prenom,
        telephone: validData.telephone,
        email: validData.email,
        adresse: validData.adresse,
        matriculeFiscal: validData.matriculeFiscal,
        notes: validData.notes,
      },
    });
    revalidatePath("/clients");
    return { success: true, id: client.id };
  } catch (error) {
    console.error("Erreur création client:", error);
    return { success: false, error: "Erreur lors de la création du client." };
  }
}

// ── Modifier un client ────────────────────────────
export async function updateClient(
  id: string,
  data: {
    type?: string;
    nom?: string;
    prenom?: string;
    telephone?: string;
    email?: string;
    adresse?: string;
    matriculeFiscal?: string;
    notes?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("clients", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const parsed = updateClientSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données client invalides." };
  }

  const validData = parsed.data;

  try {
    const updatePayload: Record<string, unknown> = {};
    if (validData.type !== undefined) updatePayload.type = validData.type;
    if (validData.nom !== undefined) updatePayload.nom = validData.nom;
    if (validData.prenom !== undefined) updatePayload.prenom = validData.prenom;
    if (validData.telephone !== undefined) updatePayload.telephone = validData.telephone;
    if (validData.email !== undefined) updatePayload.email = validData.email;
    if (validData.adresse !== undefined) updatePayload.adresse = validData.adresse;
    if (validData.matriculeFiscal !== undefined) updatePayload.matriculeFiscal = validData.matriculeFiscal;
    if (validData.notes !== undefined) updatePayload.notes = validData.notes;

    await prisma.client.update({
      where: { id },
      data: updatePayload,
    });
    revalidatePath("/clients");
    revalidatePath(`/clients/${id}`);
    return { success: true };
  } catch (error) {
    console.error("Erreur modification client:", error);
    return { success: false, error: "Erreur lors de la modification du client." };
  }
}

// ── Supprimer un client (logique) ─────────────────
export async function deleteClient(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("clients", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.client.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/clients");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression client:", error);
    return { success: false, error: "Erreur lors de la suppression du client." };
  }
}

// ── Ajouter une mesure ────────────────────────────
export async function addMesure(
  clientId: string,
  data: {
    dateReleve?: Date | string;
    poitrine?: number;
    taille?: number;
    hanches?: number;
    epaule?: number;
    longManche?: number;
    longJambe?: number;
    entrejambe?: number;
    cou?: number;
    poignet?: number;
    notes?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("clients", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const parsed = mesureSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données de mesure invalides." };
  }

  const validData = parsed.data;

  try {
    await prisma.mesure.create({
      data: {
        clientId,
        dateReleve: validData.dateReleve || new Date(),
        poitrine: validData.poitrine ?? null,
        taille: validData.taille ?? null,
        hanches: validData.hanches ?? null,
        epaule: validData.epaule ?? null,
        longManche: validData.longManche ?? null,
        longJambe: validData.longJambe ?? null,
        entrejambe: validData.entrejambe ?? null,
        cou: validData.cou ?? null,
        poignet: validData.poignet ?? null,
        notes: validData.notes ?? null,
      },
    });
    revalidatePath(`/clients/${clientId}`);
    return { success: true };
  } catch (error) {
    console.error("Erreur ajout mesure:", error);
    return { success: false, error: "Erreur lors de l'ajout de la mesure." };
  }
}

// ── Supprimer une mesure ──────────────────────────
export async function deleteMesure(
  id: string,
  clientId: string
): Promise<{ success: boolean; error?: string }> {
  const authCheck = await checkActionPermission("clients", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.mesure.delete({ where: { id } });
    revalidatePath(`/clients/${clientId}`);
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression mesure:", error);
    return { success: false, error: "Erreur lors de la suppression de la mesure." };
  }
}
