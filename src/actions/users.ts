"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { checkActionPermission } from "@/lib/permissions";
import { createUserSchema, updateUserSchema, CreateUserInput, UpdateUserInput } from "@/lib/validations/user";
import { Role } from "@prisma/client";

// ── Générateur de mot de passe sécurisé 12 caractères ────────
function genererMotDePasse(longueur = 12): string {
  const maj = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const min = "abcdefghijkmnpqrstuvwxyz";
  const num = "23456789";
  const spe = "!@#$%&*?";
  const tout = maj + min + num + spe;

  const chars = [
    maj[Math.floor(Math.random() * maj.length)],
    min[Math.floor(Math.random() * min.length)],
    num[Math.floor(Math.random() * num.length)],
    spe[Math.floor(Math.random() * spe.length)],
  ];

  for (let i = 4; i < longueur; i++) {
    chars.push(tout[Math.floor(Math.random() * tout.length)]);
  }

  return chars.sort(() => Math.random() - 0.5).join("");
}

// ── Garde stricte : Vérifier rôle PROPRIETAIRE ───────────────
async function verifierAccesProprietaire() {
  const authCheck = await checkActionPermission("utilisateurs", "read");
  if (!authCheck.allowed) {
    return { allowed: false, error: authCheck.error, session: null };
  }
  if (authCheck.session?.user?.role !== "PROPRIETAIRE") {
    return { allowed: false, error: "Accès refusé. Réservé au propriétaire.", session: null };
  }
  return { allowed: true, session: authCheck.session };
}

// ── 1. Lister les utilisateurs ──────────────────────────────
export async function getUsers(params?: {
  search?: string;
  role?: string;
  page?: number;
  pageSize?: number;
}) {
  const check = await verifierAccesProprietaire();
  if (!check.allowed) {
    return { users: [], total: 0, error: check.error };
  }

  const where: Record<string, unknown> = {};

  if (params?.role && params.role !== "TOUS") {
    where.role = params.role as Role;
  }

  if (params?.search) {
    where.OR = [
      { name: { contains: params.search, mode: "insensitive" } },
      { email: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 50;
  const skip = (page - 1) * pageSize;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        actif: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { users, total };
}

// ── 2. Créer un utilisateur ─────────────────────────────────
export async function createUser(data: CreateUserInput): Promise<{
  success: boolean;
  id?: string;
  generatedPassword?: string;
  error?: string;
}> {
  const check = await verifierAccesProprietaire();
  if (!check.allowed) return { success: false, error: check.error };

  const parsed = createUserSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données invalides." };
  }

  const { name, email, role } = parsed.data;

  try {
    // Vérifier l'unicité de l'email
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return { success: false, error: "Un utilisateur avec cet email existe déjà." };
    }

    const motDePasseClair = genererMotDePasse(12);
    const motDePasseHash = await bcrypt.hash(motDePasseClair, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        role,
        password: motDePasseHash,
        actif: true,
      },
      select: { id: true, email: true },
    });

    console.log(`[Users] Nouvel utilisateur créé : ${user.email} (${role})`);

    revalidatePath("/utilisateurs");
    return {
      success: true,
      id: user.id,
      generatedPassword: motDePasseClair,
    };
  } catch (error: any) {
    if (error?.code === "P2002") {
      return { success: false, error: "Un utilisateur avec cet email existe déjà." };
    }
    console.error("Erreur createUser:", error?.message);
    return { success: false, error: "Erreur lors de la création de l'utilisateur." };
  }
}

// ── 3. Modifier nom et rôle ─────────────────────────────────
export async function updateUser(
  id: string,
  data: UpdateUserInput
): Promise<{ success: boolean; error?: string }> {
  const check = await verifierAccesProprietaire();
  if (!check.allowed) return { success: false, error: check.error };

  const parsed = updateUserSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message || "Données invalides." };
  }

  const { name, role } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, actif: true },
    });
    if (!user) {
      return { success: false, error: "Utilisateur introuvable." };
    }

    // Protection : si l'utilisateur est PROPRIETAIRE et qu'on change son rôle vers un autre
    if (user.role === Role.PROPRIETAIRE && role && role !== Role.PROPRIETAIRE) {
      const activeProprietaires = await prisma.user.count({
        where: {
          role: Role.PROPRIETAIRE,
          actif: true,
          id: { not: id },
        },
      });
      if (activeProprietaires === 0) {
        return {
          success: false,
          error: "Impossible de retirer le rôle au dernier propriétaire actif de l'application.",
        };
      }
    }

    await prisma.user.update({
      where: { id },
      data: {
        ...(name ? { name } : {}),
        ...(role ? { role } : {}),
      },
    });

    revalidatePath("/utilisateurs");
    return { success: true };
  } catch (error: any) {
    console.error("Erreur updateUser:", error?.message);
    return { success: false, error: "Erreur lors de la mise à jour." };
  }
}

// ── 4. Réinitialiser le mot de passe ────────────────────────
export async function resetUserPassword(id: string): Promise<{
  success: boolean;
  generatedPassword?: string;
  error?: string;
}> {
  const check = await verifierAccesProprietaire();
  if (!check.allowed) return { success: false, error: check.error };

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true },
    });
    if (!user) {
      return { success: false, error: "Utilisateur introuvable." };
    }

    const nouveauMotDePasse = genererMotDePasse(12);
    const motDePasseHash = await bcrypt.hash(nouveauMotDePasse, 10);

    await prisma.user.update({
      where: { id },
      data: { password: motDePasseHash },
    });

    console.log(`[Users] Mot de passe réinitialisé pour : ${user.email}`);

    return {
      success: true,
      generatedPassword: nouveauMotDePasse,
    };
  } catch (error: any) {
    console.error("Erreur resetUserPassword:", error?.message);
    return { success: false, error: "Erreur lors de la réinitialisation du mot de passe." };
  }
}

// ── 5. Désactiver / Réactiver un utilisateur (D-003) ────────
export async function toggleUserStatus(id: string): Promise<{
  success: boolean;
  actif?: boolean;
  error?: string;
}> {
  const check = await verifierAccesProprietaire();
  if (!check.allowed) return { success: false, error: check.error };

  const currentUserId = check.session?.user?.id;

  // Interdiction formelle de se désactiver soi-même
  if (currentUserId === id) {
    return {
      success: false,
      error: "Action impossible : vous ne pouvez pas désactiver votre propre compte.",
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, actif: true },
    });
    if (!user) {
      return { success: false, error: "Utilisateur introuvable." };
    }

    const futurStatut = !user.actif;

    // Protection : si on désactive un PROPRIETAIRE, vérifier qu'il en reste au moins un autre actif
    if (!futurStatut && user.role === Role.PROPRIETAIRE) {
      const otherProprietaires = await prisma.user.count({
        where: {
          role: Role.PROPRIETAIRE,
          actif: true,
          id: { not: id },
        },
      });
      if (otherProprietaires === 0) {
        return {
          success: false,
          error: "Action impossible : impossible de désactiver le dernier propriétaire actif.",
        };
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { actif: futurStatut },
      select: { actif: true },
    });

    revalidatePath("/utilisateurs");
    return { success: true, actif: updated.actif };
  } catch (error: any) {
    console.error("Erreur toggleUserStatus:", error?.message);
    return { success: false, error: "Erreur lors du changement de statut." };
  }
}
