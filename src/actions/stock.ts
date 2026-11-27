"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { checkActionPermission } from "@/lib/permissions";

export async function getArticles(params?: {
  search?: string;
  categorie?: string;
  page?: number;
  pageSize?: number;
}) {
  const authCheck = await checkActionPermission("stock", "read");
  if (!authCheck.allowed) {
    return { articles: [], total: 0, page: 1, pageSize: 30, error: authCheck.error };
  }

  const page = params?.page || 1;
  const pageSize = params?.pageSize || 30;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = { deletedAt: null };

  if (params?.categorie && params.categorie !== "TOUS") where.categorie = params.categorie;
  if (params?.search) {
    where.OR = [
      { nom: { contains: params.search, mode: "insensitive" } },
      { reference: { contains: params.search, mode: "insensitive" } },
    ];
  }

  const [articles, total] = await Promise.all([
    prisma.article.findMany({
      where,
      include: {
        fournisseur: { select: { nom: true } },
      },
      orderBy: { nom: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.article.count({ where }),
  ]);

  // Calculate stock for each article
  const articlesWithStock = await Promise.all(
    articles.map(async (art) => {
      const result = await prisma.mouvementStock.aggregate({
        where: { articleId: art.id },
        _sum: { quantite: true },
      });
      return { ...art, stockActuel: result._sum.quantite || 0 };
    })
  );

  return { articles: articlesWithStock, total, page, pageSize };
}

export async function getArticle(id: string) {
  const authCheck = await checkActionPermission("stock", "read");
  if (!authCheck.allowed) return null;

  const article = await prisma.article.findFirst({
    where: { id, deletedAt: null },
    include: {
      fournisseur: true,
      variantes: true,
      mouvements: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!article) return null;

  const result = await prisma.mouvementStock.aggregate({
    where: { articleId: id },
    _sum: { quantite: true },
  });

  return { ...article, stockActuel: result._sum.quantite || 0 };
}

export async function createArticle(data: {
  reference: string;
  nom: string;
  categorie: string;
  unite: string;
  laize?: number;
  seuilMinimum?: number;
  emplacement?: string;
  fournisseurId?: string;
  description?: string;
}) {
  const authCheck = await checkActionPermission("stock", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    const article = await prisma.article.create({
      data: {
        reference: data.reference,
        nom: data.nom,
        categorie: data.categorie as "TISSU" | "DOUBLURE" | "FIL" | "BOUTON" | "FERMETURE" | "ETIQUETTE" | "EMBALLAGE" | "ELASTIQUE" | "AUTRE",
        unite: data.unite as "METRE" | "PIECE" | "BOBINE" | "KG" | "ROULEAU",
        laize: data.laize ?? null,
        seuilMinimum: data.seuilMinimum ?? 0,
        emplacement: data.emplacement || null,
        fournisseurId: data.fournisseurId || null,
        description: data.description || null,
      },
    });
    revalidatePath("/stock");
    return { success: true, id: article.id };
  } catch (error) {
    console.error("Erreur création article:", error);
    return { success: false, error: "Erreur lors de la création." };
  }
}

export async function updateArticle(id: string, data: {
  reference?: string;
  nom?: string;
  categorie?: string;
  unite?: string;
  laize?: number;
  seuilMinimum?: number;
  emplacement?: string;
  fournisseurId?: string;
  description?: string;
}) {
  const authCheck = await checkActionPermission("stock", "update");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.article.update({ where: { id }, data: data as Record<string, unknown> });
    revalidatePath("/stock");
    return { success: true };
  } catch (error) {
    console.error("Erreur modification article:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function deleteArticle(id: string) {
  const authCheck = await checkActionPermission("stock", "delete");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  try {
    await prisma.article.update({ where: { id }, data: { deletedAt: new Date() } });
    revalidatePath("/stock");
    return { success: true };
  } catch (error) {
    console.error("Erreur suppression article:", error);
    return { success: false, error: "Erreur." };
  }
}

export async function createMouvement(data: {
  articleId: string;
  type: string;
  quantite: number;
  coutUnitaire?: number;
  reference?: string;
  motif?: string;
  userId?: string;
}) {
  const authCheck = await checkActionPermission("stock", "create");
  if (!authCheck.allowed) return { success: false, error: authCheck.error };

  const finalUserId = data.userId || authCheck.session.user.id;

  const rawQty = Number(data.quantite);
  if (isNaN(rawQty) || rawQty === 0) {
    return { success: false, error: "La quantité doit être un nombre non nul." };
  }

  const type = data.type as "ENTREE" | "SORTIE" | "AJUSTEMENT" | "RETOUR" | "COUPE_OF" | "RECEPTION" | "INVENTAIRE";

  // Règle 1 : Forcer le signe selon le type
  let quantiteEffective: number;
  if (type === "ENTREE" || type === "RECEPTION" || type === "RETOUR") {
    quantiteEffective = Math.abs(rawQty);
  } else if (type === "SORTIE" || type === "COUPE_OF") {
    quantiteEffective = -Math.abs(rawQty);
  } else if (type === "AJUSTEMENT" || type === "INVENTAIRE") {
    quantiteEffective = rawQty;
  } else {
    return { success: false, error: `Type de mouvement non reconnu : '${data.type}'.` };
  }

  // Règle 2 : Transaction atomique et interdiction de stock négatif (sauf AJUSTEMENT)
  try {
    const result = await prisma.$transaction(async (tx) => {
      const stockResult = await tx.mouvementStock.aggregate({
        where: { articleId: data.articleId },
        _sum: { quantite: true },
      });
      const stockAvant = stockResult._sum.quantite || 0;
      const stockApres = stockAvant + quantiteEffective;

      if (stockApres < 0 && type !== "AJUSTEMENT") {
        throw new Error(
          `Stock insuffisant : stock actuel (${stockAvant}), quantité demandée (${quantiteEffective}), solde résultant négatif (${stockApres}).`
        );
      }

      const mouvement = await tx.mouvementStock.create({
        data: {
          articleId: data.articleId,
          type,
          quantite: quantiteEffective,
          quantiteAvant: stockAvant,
          coutUnitaire: data.coutUnitaire ?? 0,
          reference: data.reference || null,
          motif: data.motif || null,
          userId: finalUserId,
        },
      });

      return { mouvement, stockApres };
    });

    revalidatePath("/stock");
    revalidatePath(`/stock/${data.articleId}`);
    return { success: true, id: result.mouvement.id, stockApres: result.stockApres };
  } catch (error: any) {
    console.error("Erreur mouvement stock:", error);
    return { success: false, error: error.message || "Erreur lors de l'enregistrement du mouvement." };
  }
}

export async function getMouvements(articleId?: string, page = 1, pageSize = 30) {
  const authCheck = await checkActionPermission("stock", "read");
  if (!authCheck.allowed) {
    return { mouvements: [], total: 0, page: 1, pageSize: 30, error: authCheck.error };
  }

  const where: Record<string, unknown> = {};
  if (articleId) where.articleId = articleId;
  const skip = (page - 1) * pageSize;

  const [mouvements, total] = await Promise.all([
    prisma.mouvementStock.findMany({
      where,
      include: {
        article: { select: { nom: true, reference: true, unite: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.mouvementStock.count({ where }),
  ]);

  return { mouvements, total, page, pageSize };
}
