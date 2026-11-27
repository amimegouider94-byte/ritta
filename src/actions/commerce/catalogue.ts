"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DepotStock, TypeMouvementProduit } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { checkActionPermission, type RoleName } from "@/lib/permissions";

function canViewCosts(role: RoleName): boolean {
  return role === "PROPRIETAIRE" || role === "COMPTABLE";
}

const ProduitFiniCreateSchema = z.object({
  reference: z.string().trim().min(2, "Référence requise").max(60),
  nom: z.string().trim().min(2, "Nom requis").max(150),
  collection: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  modeleId: z.string().optional().nullable(),
  prixVenteTtc: z.number().int().min(0, "Prix de vente invalide"),
  coutMatiereEstime: z.number().int().min(0).default(0),
  coutMoFixeMillimes: z.number().int().min(0).default(0),
  fraisAccessoires: z.number().int().min(0).default(0),
  typeGrilleTailles: z.enum(["LETTRES", "CHIFFRES"]).default("LETTRES"),
  photoPrincipale: z.string().trim().max(500).optional().nullable(),
  actif: z.boolean().default(true),
  variantesInitiales: z
    .array(
      z.object({
        sku: z.string().trim().min(2).max(80),
        taille: z.string().trim().min(1).max(20),
        couleur: z.string().trim().min(1).max(60),
        depot: z.nativeEnum(DepotStock).default(DepotStock.ATELIER),
        seuilAlerte: z.number().int().min(0).default(2),
        stockInitial: z.number().int().min(0).default(0),
      })
    )
    .optional(),
});

const ProduitFiniUpdateSchema = z.object({
  nom: z.string().trim().min(2).max(150).optional(),
  collection: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(1000).optional().nullable(),
  prixVenteTtc: z.number().int().min(0).optional(),
  coutMatiereEstime: z.number().int().min(0).optional(),
  coutMoFixeMillimes: z.number().int().min(0).optional(),
  fraisAccessoires: z.number().int().min(0).optional(),
  typeGrilleTailles: z.enum(["LETTRES", "CHIFFRES"]).optional(),
  photoPrincipale: z.string().trim().max(500).optional().nullable(),
  actif: z.boolean().optional(),
});

const VarianteCreateSchema = z.object({
  produitFiniId: z.string().min(1),
  sku: z.string().trim().min(2, "SKU requis").max(80),
  taille: z.string().trim().min(1, "Taille requise").max(20),
  couleur: z.string().trim().min(1, "Couleur requise").max(60),
  codeBarre: z.string().trim().max(80).optional().nullable(),
  depot: z.nativeEnum(DepotStock).default(DepotStock.ATELIER),
  seuilAlerte: z.number().int().min(0).default(2),
  stockInitial: z.number().int().min(0).default(0),
});

const AjusterStockSchema = z.object({
  varianteId: z.string().min(1),
  type: z.enum(["AJUSTEMENT_INVENTAIRE", "REBUT_DEGRADATION"]),
  quantiteDelta: z.number().int().refine((v) => v !== 0, "La quantité ne peut pas être 0"),
  motif: z.string().trim().min(2, "Motif requis").max(300),
});

export async function getProduitsFinis(filters?: {
  search?: string;
  collection?: string;
  actifOnly?: boolean;
}) {
  const authCheck = await checkActionPermission("catalogue", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const showCosts = canViewCosts(authCheck.session.user.role);

  const where: any = { deletedAt: null };
  if (filters?.actifOnly) where.actif = true;
  if (filters?.collection && filters.collection !== "ALL") {
    where.collection = filters.collection;
  }
  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { nom: { contains: q, mode: "insensitive" } },
      { reference: { contains: q, mode: "insensitive" } },
      { collection: { contains: q, mode: "insensitive" } },
      {
        variantes: {
          some: {
            deletedAt: null,
            OR: [
              { sku: { contains: q, mode: "insensitive" } },
              { couleur: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      },
    ];
  }

  const produits = await prisma.produitFini.findMany({
    where,
    include: {
      variantes: {
        where: { deletedAt: null },
        orderBy: [{ couleur: "asc" }, { taille: "asc" }],
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const varianteIds = produits.flatMap((p) => p.variantes.map((v) => v.id));
  const sums = varianteIds.length
    ? await prisma.mouvementStockProduit.groupBy({
        by: ["varianteId"],
        where: { varianteId: { in: varianteIds } },
        _sum: { quantite: true },
      })
    : [];

  const stockMap = new Map<string, number>();
  for (const row of sums) {
    stockMap.set(row.varianteId, row._sum.quantite ?? 0);
  }

  const data = produits.map((p) => {
    const variantes = p.variantes.map((v) => {
      const stockDisponible = stockMap.get(v.id) ?? 0;
      return {
        ...v,
        stockDisponible,
        estEnAlerte: stockDisponible <= v.seuilAlerte,
      };
    });
    const stockTotal = variantes.reduce((acc, v) => acc + v.stockDisponible, 0);

    return {
      id: p.id,
      reference: p.reference,
      nom: p.nom,
      collection: p.collection,
      description: p.description,
      modeleId: p.modeleId,
      prixVenteTtc: p.prixVenteTtc,
      coutMatiereEstime: showCosts ? p.coutMatiereEstime : undefined,
      coutMoFixeMillimes: showCosts ? p.coutMoFixeMillimes : undefined,
      fraisAccessoires: showCosts ? p.fraisAccessoires : undefined,
      coutRevientEstime: showCosts ? p.coutRevientEstime : undefined,
      margeEstimee: showCosts ? p.prixVenteTtc - p.coutRevientEstime : undefined,
      typeGrilleTailles: p.typeGrilleTailles,
      photoPrincipale: p.photoPrincipale,
      actif: p.actif,
      createdAt: p.createdAt,
      variantes,
      stockTotal,
    };
  });

  return { success: true as const, data, canViewCosts: showCosts };
}

export async function getProduitFini(id: string) {
  const authCheck = await checkActionPermission("catalogue", "read");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const showCosts = canViewCosts(authCheck.session.user.role);

  const produit = await prisma.produitFini.findFirst({
    where: { id, deletedAt: null },
    include: {
      variantes: {
        where: { deletedAt: null },
        orderBy: [{ couleur: "asc" }, { taille: "asc" }],
      },
    },
  });

  if (!produit) {
    return { success: false as const, error: "Produit fini introuvable" };
  }

  const varianteIds = produit.variantes.map((v) => v.id);
  const [sums, mouvements] = await Promise.all([
    varianteIds.length
      ? prisma.mouvementStockProduit.groupBy({
          by: ["varianteId"],
          where: { varianteId: { in: varianteIds } },
          _sum: { quantite: true },
        })
      : Promise.resolve([]),
    varianteIds.length
      ? prisma.mouvementStockProduit.findMany({
          where: { varianteId: { in: varianteIds } },
          include: {
            variante: { select: { sku: true, taille: true, couleur: true } },
            user: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : Promise.resolve([]),
  ]);

  const stockMap = new Map<string, number>();
  for (const row of sums) {
    stockMap.set(row.varianteId, row._sum.quantite ?? 0);
  }

  const variantes = produit.variantes.map((v) => {
    const stockDisponible = stockMap.get(v.id) ?? 0;
    return {
      ...v,
      stockDisponible,
      estEnAlerte: stockDisponible <= v.seuilAlerte,
    };
  });

  return {
    success: true as const,
    canViewCosts: showCosts,
    data: {
      id: produit.id,
      reference: produit.reference,
      nom: produit.nom,
      collection: produit.collection,
      description: produit.description,
      modeleId: produit.modeleId,
      prixVenteTtc: produit.prixVenteTtc,
      coutMatiereEstime: showCosts ? produit.coutMatiereEstime : undefined,
      coutMoFixeMillimes: showCosts ? produit.coutMoFixeMillimes : undefined,
      fraisAccessoires: showCosts ? produit.fraisAccessoires : undefined,
      coutRevientEstime: showCosts ? produit.coutRevientEstime : undefined,
      typeGrilleTailles: produit.typeGrilleTailles,
      photoPrincipale: produit.photoPrincipale,
      actif: produit.actif,
      createdAt: produit.createdAt,
      variantes,
      mouvements: mouvements.map((m) => ({
        ...m,
        coutUnitaireRevient: showCosts ? m.coutUnitaireRevient : undefined,
      })),
    },
  };
}

export async function createProduitFini(input: z.infer<typeof ProduitFiniCreateSchema>) {
  const authCheck = await checkActionPermission("catalogue", "create");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = ProduitFiniCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message || "Données invalides" };
  }

  const data = parsed.data;
  const coutRevientEstime =
    data.coutMatiereEstime + data.coutMoFixeMillimes + data.fraisAccessoires;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const existingRef = await tx.produitFini.findUnique({
        where: { reference: data.reference },
      });
      if (existingRef) {
        throw new Error(`La référence '${data.reference}' existe déjà.`);
      }

      const produit = await tx.produitFini.create({
        data: {
          reference: data.reference,
          nom: data.nom,
          collection: data.collection || null,
          description: data.description || null,
          modeleId: data.modeleId || null,
          prixVenteTtc: data.prixVenteTtc,
          coutMatiereEstime: data.coutMatiereEstime,
          coutMoFixeMillimes: data.coutMoFixeMillimes,
          fraisAccessoires: data.fraisAccessoires,
          coutRevientEstime,
          typeGrilleTailles: data.typeGrilleTailles,
          photoPrincipale: data.photoPrincipale || null,
          actif: data.actif,
        },
      });

      if (data.variantesInitiales && data.variantesInitiales.length > 0) {
        for (const v of data.variantesInitiales) {
          const variante = await tx.varianteProduit.create({
            data: {
              produitFiniId: produit.id,
              sku: v.sku,
              taille: v.taille,
              couleur: v.couleur,
              depot: v.depot,
              seuilAlerte: v.seuilAlerte,
            },
          });

          if (v.stockInitial > 0) {
            await tx.mouvementStockProduit.create({
              data: {
                varianteId: variante.id,
                type: TypeMouvementProduit.AJUSTEMENT_INVENTAIRE,
                quantite: v.stockInitial,
                quantiteAvant: 0,
                coutUnitaireRevient: coutRevientEstime,
                motif: "Stock initial à la création du modèle",
                userId: authCheck.session.user.id,
              },
            });
          }
        }
      }

      return produit;
    });

    revalidatePath("/commerce/catalogue");
    revalidatePath("/commerce");
    return { success: true as const, data: created };
  } catch (err: any) {
    return { success: false as const, error: err?.message || "Erreur lors de la création" };
  }
}

export async function updateProduitFini(
  id: string,
  input: z.infer<typeof ProduitFiniUpdateSchema>
) {
  const authCheck = await checkActionPermission("catalogue", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = ProduitFiniUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message || "Données invalides" };
  }

  const existing = await prisma.produitFini.findFirst({
    where: { id, deletedAt: null },
  });
  if (!existing) {
    return { success: false as const, error: "Produit introuvable" };
  }

  const d = parsed.data;
  const coutMatiere = d.coutMatiereEstime ?? existing.coutMatiereEstime;
  const coutMo = d.coutMoFixeMillimes ?? existing.coutMoFixeMillimes;
  const fraisAcc = d.fraisAccessoires ?? existing.fraisAccessoires;

  const updated = await prisma.produitFini.update({
    where: { id },
    data: {
      ...d,
      coutRevientEstime: coutMatiere + coutMo + fraisAcc,
    },
  });

  revalidatePath("/commerce/catalogue");
  revalidatePath(`/commerce/catalogue/${id}`);
  return { success: true as const, data: updated };
}

export async function deleteProduitFini(id: string) {
  const authCheck = await checkActionPermission("catalogue", "delete");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  await prisma.produitFini.update({
    where: { id },
    data: { deletedAt: new Date(), actif: false },
  });

  revalidatePath("/commerce/catalogue");
  return { success: true as const };
}

export async function createVariante(input: z.infer<typeof VarianteCreateSchema>) {
  const authCheck = await checkActionPermission("catalogue", "create");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = VarianteCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message || "Données invalides" };
  }

  const d = parsed.data;
  try {
    const variante = await prisma.$transaction(async (tx) => {
      const produit = await tx.produitFini.findFirst({
        where: { id: d.produitFiniId, deletedAt: null },
      });
      if (!produit) throw new Error("Produit fini introuvable");

      const existingSku = await tx.varianteProduit.findUnique({ where: { sku: d.sku } });
      if (existingSku) throw new Error(`Le SKU '${d.sku}' existe déjà.`);

      const v = await tx.varianteProduit.create({
        data: {
          produitFiniId: d.produitFiniId,
          sku: d.sku,
          taille: d.taille,
          couleur: d.couleur,
          codeBarre: d.codeBarre || null,
          depot: d.depot,
          seuilAlerte: d.seuilAlerte,
        },
      });

      if (d.stockInitial > 0) {
        await tx.mouvementStockProduit.create({
          data: {
            varianteId: v.id,
            type: TypeMouvementProduit.AJUSTEMENT_INVENTAIRE,
            quantite: d.stockInitial,
            quantiteAvant: 0,
            coutUnitaireRevient: produit.coutRevientEstime,
            motif: "Stock initial variante",
            userId: authCheck.session.user.id,
          },
        });
      }

      return v;
    });

    revalidatePath("/commerce/catalogue");
    revalidatePath(`/commerce/catalogue/${d.produitFiniId}`);
    return { success: true as const, data: variante };
  } catch (err: any) {
    return { success: false as const, error: err?.message || "Erreur création variante" };
  }
}

export async function deleteVariante(id: string) {
  const authCheck = await checkActionPermission("catalogue", "delete");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const v = await prisma.varianteProduit.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  revalidatePath("/commerce/catalogue");
  revalidatePath(`/commerce/catalogue/${v.produitFiniId}`);
  return { success: true as const };
}

export async function ajusterStockVariante(input: z.infer<typeof AjusterStockSchema>) {
  const authCheck = await checkActionPermission("catalogue", "update");
  if (!authCheck.allowed) {
    return { success: false as const, error: authCheck.error };
  }

  const parsed = AjusterStockSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message || "Données invalides" };
  }

  const d = parsed.data;
  try {
    const mvt = await prisma.$transaction(async (tx) => {
      const variante = await tx.varianteProduit.findFirst({
        where: { id: d.varianteId, deletedAt: null },
        include: { produitFini: true },
      });
      if (!variante) throw new Error("Variante introuvable");

      const agg = await tx.mouvementStockProduit.aggregate({
        where: { varianteId: d.varianteId },
        _sum: { quantite: true },
      });
      const stockAvant = agg._sum.quantite ?? 0;

      const delta = d.type === "REBUT_DEGRADATION" ? -Math.abs(d.quantiteDelta) : d.quantiteDelta;
      if (stockAvant + delta < 0) {
        throw new Error(`Stock insuffisant (disponible: ${stockAvant}, demandé: ${delta}).`);
      }

      return tx.mouvementStockProduit.create({
        data: {
          varianteId: d.varianteId,
          type:
            d.type === "REBUT_DEGRADATION"
              ? TypeMouvementProduit.REBUT_DEGRADATION
              : TypeMouvementProduit.AJUSTEMENT_INVENTAIRE,
          quantite: delta,
          quantiteAvant: stockAvant,
          coutUnitaireRevient: variante.produitFini.coutRevientEstime,
          motif: d.motif,
          userId: authCheck.session.user.id,
        },
      });
    });

    revalidatePath("/commerce/catalogue");
    return { success: true as const, data: mvt };
  } catch (err: any) {
    return { success: false as const, error: err?.message || "Erreur ajustement stock" };
  }
}
