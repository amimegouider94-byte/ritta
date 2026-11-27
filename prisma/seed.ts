import { PrismaClient, Role, CategorieArticle, UniteArticle, TypeClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Début du seed Mon Atelier...");

  // ── 1. SOCIÉTÉ ──────────────────────────────────────────
  const societe = await prisma.societe.upsert({
    where: { id: "default-societe" },
    update: {},
    create: {
      id: "default-societe",
      raisonSociale: "Mon Atelier",
      matriculeFiscal: "1234567/A/M/000",
      registreCommerce: "B1234562026",
      adresse: "Rue de la Mode, Tunis",
      telephone: "+216 71 000 000",
      email: "contact@monatelier.tn",
      tvaDefaut: 19,
      timbreFiscal: 1000,
      timbreActif: true,
      rasDefaut: 0,
      rasActif: false,
      rasSeuilMillimes: 1000000,
      frauxGenerauxPct: 15,
      margeCiblePct: 30,
    },
  });
  console.log(`✓ Société : ${societe.raisonSociale}`);

  // ── 2. UTILISATEUR PROPRIETAIRE (ADMIN) ──────────────────
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error("Variables SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD requises dans l'environnement !");
  }

  const adminHashedPassword = await bcrypt.hash(adminPassword, 10);
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Administrateur Atelier",
      role: Role.PROPRIETAIRE,
      actif: true,
      password: adminHashedPassword,
    },
    create: {
      name: "Administrateur Atelier",
      email: adminEmail,
      password: adminHashedPassword,
      role: Role.PROPRIETAIRE,
      actif: true,
    },
  });
  console.log(`✓ Propriétaire (Admin) : ${adminUser.email}`);

  // ── 3. UTILISATEURS DE TEST PAR RÔLE (hors production) ──
  if (process.env.NODE_ENV !== "production") {
    const testPassword = process.env.SEED_TEST_PASSWORD || adminPassword;
    const testHashedPassword = await bcrypt.hash(testPassword, 10);

    const testUsers: Array<{ email: string; name: string; role: Role }> = [
      { email: "comptable@monatelier.tn", name: "Comptable Test", role: Role.COMPTABLE },
      { email: "chef.atelier@monatelier.tn", name: "Chef Atelier Test", role: Role.CHEF_ATELIER },
      { email: "magasinier@monatelier.tn", name: "Magasinier Test", role: Role.MAGASINIER },
      { email: "vendeur@monatelier.tn", name: "Vendeur Test", role: Role.VENDEUR },
    ];

    for (const u of testUsers) {
      await prisma.user.upsert({
        where: { email: u.email },
        update: {
          name: u.name,
          role: u.role,
          actif: true,
          password: testHashedPassword,
        },
        create: {
          name: u.name,
          email: u.email,
          password: testHashedPassword,
          role: u.role,
          actif: true,
        },
      });
      console.log(`✓ Utilisateur test : ${u.email} [${u.role}]`);
    }
  }

  // ── 4. TABLE SEQUENCE (numérotation atomique) ───────────
  const anneeCourante = new Date().getFullYear();
  const sequenceTypes = ["FA", "DV", "AV", "CMD", "OF", "BC", "BR", "FF", "VTE", "RET"];

  for (const type of sequenceTypes) {
    await prisma.sequence.upsert({
      where: {
        type_annee: {
          type,
          annee: anneeCourante,
        },
      },
      update: {}, // Ne pas écraser l'existant
      create: {
        type,
        annee: anneeCourante,
        dernier: 0,
      },
    });
  }
  console.log(`✓ Séquences ${anneeCourante} initialisées : ${sequenceTypes.join(", ")}`);

  // ── 5. FOURNISSEURS (3 démo) ─────────────────────────────
  const fournisseursData = [
    {
      id: "fourn-1",
      nom: "Textiles du Sahel",
      contact: "Karim Ben Salah",
      telephone: "+216 73 111 222",
      email: "contact@textiles-sahel.tn",
      adresse: "Zone Industrielle, Sousse",
      delaiLivraison: 5,
    },
    {
      id: "fourn-2",
      nom: "Mercerie Centrale Tunis",
      contact: "Leila Mansour",
      telephone: "+216 71 333 444",
      email: "commandes@mercerie-centrale.tn",
      adresse: "Rue d'Espagne, Tunis",
      delaiLivraison: 2,
    },
    {
      id: "fourn-3",
      nom: "Filatures Modernes",
      contact: "Mohamed Dridi",
      telephone: "+216 72 555 666",
      email: "ventes@filatures-modernes.tn",
      adresse: "Route de Bizerte, Mateur",
      delaiLivraison: 7,
    },
  ];

  for (const f of fournisseursData) {
    await prisma.fournisseur.upsert({
      where: { id: f.id },
      update: f,
      create: f,
    });
  }
  console.log(`✓ 3 Fournisseurs insérés`);

  // ── 6. ARTICLES (10 démo) ────────────────────────────────
  const articlesData = [
    {
      id: "art-1",
      reference: "TIS-COTN-001",
      nom: "Tissu Coton Popeline Blanc",
      categorie: CategorieArticle.TISSU,
      unite: UniteArticle.METRE,
      laize: 150,
      seuilMinimum: 20,
      emplacement: "A-01",
      fournisseurId: "fourn-1",
    },
    {
      id: "art-2",
      reference: "TIS-LIN-002",
      nom: "Tissu Lin Lavé Naturel",
      categorie: CategorieArticle.TISSU,
      unite: UniteArticle.METRE,
      laize: 140,
      seuilMinimum: 15,
      emplacement: "A-02",
      fournisseurId: "fourn-1",
    },
    {
      id: "art-3",
      reference: "TIS-SOIE-003",
      nom: "Soie Sauvage Bleue",
      categorie: CategorieArticle.TISSU,
      unite: UniteArticle.METRE,
      laize: 130,
      seuilMinimum: 10,
      emplacement: "A-03",
      fournisseurId: "fourn-1",
    },
    {
      id: "art-4",
      reference: "DOUB-POLY-001",
      nom: "Doublure Polyester Noire",
      categorie: CategorieArticle.DOUBLURE,
      unite: UniteArticle.METRE,
      laize: 140,
      seuilMinimum: 30,
      emplacement: "B-01",
      fournisseurId: "fourn-1",
    },
    {
      id: "art-5",
      reference: "FIL-POLY-001",
      nom: "Fil Polyester Blanc 1000m",
      categorie: CategorieArticle.FIL,
      unite: UniteArticle.BOBINE,
      seuilMinimum: 5,
      emplacement: "C-01",
      fournisseurId: "fourn-3",
    },
    {
      id: "art-6",
      reference: "FIL-POLY-002",
      nom: "Fil Polyester Noir 1000m",
      categorie: CategorieArticle.FIL,
      unite: UniteArticle.BOBINE,
      seuilMinimum: 5,
      emplacement: "C-02",
      fournisseurId: "fourn-3",
    },
    {
      id: "art-7",
      reference: "BTN-NACR-001",
      nom: "Bouton Nacre 15mm",
      categorie: CategorieArticle.BOUTON,
      unite: UniteArticle.PIECE,
      seuilMinimum: 100,
      emplacement: "D-01",
      fournisseurId: "fourn-2",
    },
    {
      id: "art-8",
      reference: "BTN-CORNE-002",
      nom: "Bouton Corne Veste 20mm",
      categorie: CategorieArticle.BOUTON,
      unite: UniteArticle.PIECE,
      seuilMinimum: 50,
      emplacement: "D-02",
      fournisseurId: "fourn-2",
    },
    {
      id: "art-9",
      reference: "ZIP-INV-001",
      nom: "Fermeture Invisible 50cm Blanc",
      categorie: CategorieArticle.FERMETURE,
      unite: UniteArticle.PIECE,
      seuilMinimum: 25,
      emplacement: "D-03",
      fournisseurId: "fourn-2",
    },
    {
      id: "art-10",
      reference: "ELAST-001",
      nom: "Élastique Souple 30mm",
      categorie: CategorieArticle.ELASTIQUE,
      unite: UniteArticle.METRE,
      seuilMinimum: 20,
      emplacement: "C-03",
      fournisseurId: "fourn-2",
    },
  ];

  for (const a of articlesData) {
    await prisma.article.upsert({
      where: { reference: a.reference },
      update: a,
      create: a,
    });
  }
  console.log(`✓ 10 Articles insérés`);

  // ── 7. CLIENTS (5 démo) ──────────────────────────────────
  const clientsData = [
    {
      id: "client-1",
      type: TypeClient.PARTICULIER,
      nom: "Ben Amor",
      prenom: "Sarra",
      telephone: "+216 98 111 222",
      email: "sarra.benamor@gmail.com",
      adresse: "Ennasr 2, Ariana",
      notes: "Cliente fidèle, retouches et sur-mesure",
    },
    {
      id: "client-2",
      type: TypeClient.PARTICULIER,
      nom: "Trabelsi",
      prenom: "Youssef",
      telephone: "+216 97 333 444",
      email: "youssef.trabelsi@yahoo.fr",
      adresse: "Menzah 6, Tunis",
      notes: "Costumes sur-mesure",
    },
    {
      id: "client-3",
      type: TypeClient.PROFESSIONNEL,
      nom: "Hôtel Les Palmiers",
      prenom: null,
      telephone: "+216 72 444 555",
      email: "achats@hotel-lespalmiers.tn",
      adresse: "Zone Touristique, Hammamet",
      matriculeFiscal: "9876543/B/P/000",
      notes: "Uniformes personnel hôtelier",
    },
    {
      id: "client-4",
      type: TypeClient.PARTICULIER,
      nom: "Gharbi",
      prenom: "Ines",
      telephone: "+216 22 666 777",
      email: "ines.gharbi@outlook.com",
      adresse: "La Marsa, Tunis",
      notes: "Robes de soirée",
    },
    {
      id: "client-5",
      type: TypeClient.PROFESSIONNEL,
      nom: "Clinique El Amen",
      prenom: null,
      telephone: "+216 71 888 999",
      email: "logistique@clinique-elamen.tn",
      adresse: "Mutuelleville, Tunis",
      matriculeFiscal: "5432109/C/M/000",
      notes: "Blouses médicales en série",
    },
  ];

  for (const c of clientsData) {
    await prisma.client.upsert({
      where: { id: c.id },
      update: c,
      create: c,
    });
  }
  console.log(`✓ 5 Clients insérés`);

  // ── 8. BILAN DU SEED ────────────────────────────────────
  const [nbSociete, nbUsers, nbSequences, nbFournisseurs, nbArticles, nbClients] = await Promise.all([
    prisma.societe.count(),
    prisma.user.count(),
    prisma.sequence.count(),
    prisma.fournisseur.count(),
    prisma.article.count(),
    prisma.client.count(),
  ]);

  console.log("\n📊 Nombre de lignes par table :");
  console.log(`- Societe      : ${nbSociete}`);
  console.log(`- User         : ${nbUsers}`);
  console.log(`- Sequence     : ${nbSequences}`);
  console.log(`- Fournisseur  : ${nbFournisseurs}`);
  console.log(`- Article      : ${nbArticles}`);
  console.log(`- Client       : ${nbClients}`);

  console.log("\n✅ Seed terminé avec succès !");
}

main()
  .catch((e) => {
    console.error("❌ Erreur dans le seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
