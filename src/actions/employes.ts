"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkActionPermission } from "@/lib/permissions";
import type { PosteEmploye, ModeRemuneration } from "@prisma/client";

export async function getEmployes(params?: {
  search?: string;
  poste?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("employes", "read");
  if (!authCheck.allowed) {
    return { employes: [], total: 0, page: 1, pageSize: 20, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };
  if (params?.poste && params.poste !== "TOUS") where.poste = params.poste;
  if (params?.search) {
    where.OR = [
      { nom: { contains: params.search, mode: "insensitive" } },
      { prenom: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [employes, total] = await Promise.all([
    prisma.employe.findMany({
      where,
      include: {
        _count: { select: { etapes: true, baremes: true } },
      },
      orderBy: { nom: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.employe.count({ where }),
  ]);

  return { employes, total, page, pageSize };
}

export async function getEmploye(id: string) {
  const authCheck = await checkActionPermission("employes", "read");
  if (!authCheck.allowed) return null;

  return prisma.employe.findFirst({
    where: { id, deletedAt: null },
    include: {
      baremes: { include: { modele: { select: { nom: true } } } },
      etapes: {
        where: { statut: "TERMINE" },
        include: { of: { select: { numero: true, modeleNom: true } } },
        orderBy: { dateFinReel: "desc" },
        take: 20,
      },
    },
  });
}

export async function createEmploye(data: {
  nom: string;
  prenom: string;
  poste: string;
  telephone?: string;
  email?: string;
  dateEmbauche?: string;
  typeRemuneration?: string;
  salaireBaseMillimes?: number;
  actif?: boolean;
}) {
  const authCheck = await checkActionPermission("employes", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const emp = await prisma.employe.create({
      data: {
        nom: data.nom,
        prenom: data.prenom,
        poste: data.poste as PosteEmploye,
        telephone: data.telephone || null,
        email: data.email || null,
        dateEmbauche: data.dateEmbauche ? new Date(data.dateEmbauche) : new Date(),
        modeRemuneration: (data.typeRemuneration || "MENSUEL") as ModeRemuneration,
        salaireBase: data.salaireBaseMillimes ?? 0,
        actif: data.actif ?? true,
      },
    });
    revalidatePath("/employes");
    return { success: true, id: emp.id };
  } catch (error) {
    console.error("Erreur création employé:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function updateEmploye(id: string, data: Record<string, unknown>) {
  const authCheck = await checkActionPermission("employes", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.employe.update({ where: { id }, data });
    revalidatePath("/employes");
    return { success: true };
  } catch (error) {
    console.error("Erreur modification employé:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function toggleEmployeActif(id: string, actif: boolean) {
  const authCheck = await checkActionPermission("employes", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.employe.update({ where: { id }, data: { actif } });
    revalidatePath("/employes");
    return { success: true };
  } catch (error) {
    console.error("Erreur toggle actif:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function deleteEmploye(id: string) {
  const authCheck = await checkActionPermission("employes", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.employe.update({ where: { id }, data: { deletedAt: new Date(), actif: false } });
    revalidatePath("/employes");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression employé:", error);
    return { success: false, error: "Erreur." };
  }
}

// ── Re-exports gestion des utilisateurs système (extension) ──
import {
  getUsers as _getUsers,
  createUser as _createUser,
  updateUser as _updateUser,
  resetUserPassword as _resetUserPassword,
  toggleUserStatus as _toggleUserStatus,
} from "./users";

export async function getUsers(params?: Parameters<typeof _getUsers>[0]) {
  return _getUsers(params);
}

export async function createUser(data: Parameters<typeof _createUser>[0]) {
  return _createUser(data);
}

export async function updateUser(id: string, data: Parameters<typeof _updateUser>[1]) {
  return _updateUser(id, data);
}

export async function resetUserPassword(id: string) {
  return _resetUserPassword(id);
}

export async function toggleUserStatus(id: string) {
  return _toggleUserStatus(id);
}
