"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkActionPermission } from "@/lib/permissions";

export async function getSociete() {
  const authCheck = await checkActionPermission("parametres", "read");
  if (!authCheck.allowed) return null;

  const societe = await prisma.societe.findFirst();
  return societe;
}

export async function upsertSociete(data: {
  raisonSociale: string;
  matriculeFiscal?: string;
  registreCommerce?: string;
  adresse?: string;
  telephone?: string;
  email?: string;
  rib?: string;
  tvaDefaut?: number;
  timbreFiscal?: number;
  timbreActif?: boolean;
  rasDefaut?: number;
  rasActif?: boolean;
  rasSeuilMillimes?: number;
  frauxGenerauxPct?: number;
  margeCiblePct?: number;
}) {
  const authCheck = await checkActionPermission("parametres", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const existing = await prisma.societe.findFirst();
    if (existing) {
      await prisma.societe.update({
        where: { id: existing.id },
        data: {
          raisonSociale: data.raisonSociale,
          matriculeFiscal: data.matriculeFiscal || null,
          registreCommerce: data.registreCommerce || null,
          adresse: data.adresse || null,
          telephone: data.telephone || null,
          email: data.email || null,
          rib: data.rib || null,
          tvaDefaut: data.tvaDefaut ?? 19,
          timbreFiscal: data.timbreFiscal ?? 1000,
          timbreActif: data.timbreActif ?? true,
          rasDefaut: data.rasDefaut ?? 0,
          rasActif: data.rasActif ?? false,
          rasSeuilMillimes: data.rasSeuilMillimes ?? 1000000,
          frauxGenerauxPct: data.frauxGenerauxPct ?? 15,
          margeCiblePct: data.margeCiblePct ?? 30,
        },
      });
    } else {
      await prisma.societe.create({ data: data as any });
    }
    revalidatePath("/parametres");
    return { success: true };
  } catch (error) {
    console.error("Erreur sauvegarde société:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function getUsers() {
  const authCheck = await checkActionPermission("parametres", "read");
  if (!authCheck.allowed) return [];

  return prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, actif: true, createdAt: true },
    orderBy: { name: "asc" },
  });
}

export async function updateUserRole(userId: string, role: string) {
  const authCheck = await checkActionPermission("parametres", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { role: role as "PROPRIETAIRE" | "COMPTABLE" | "CHEF_ATELIER" | "MAGASINIER" | "VENDEUR" },
    });
    revalidatePath("/parametres");
    return { success: true };
  } catch (error) {
    console.error("Erreur rôle:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function toggleUserActif(id: string, actif: boolean) {
  const authCheck = await checkActionPermission("parametres", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.user.update({ where: { id }, data: { actif } });
    revalidatePath("/parametres");
    return { success: true };
  } catch (error) {
    console.error("Erreur toggle user:", error);
    return { success: false, error: "Erreur." };
  }
}
