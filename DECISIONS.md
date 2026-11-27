# Décisions techniques — Mon Atelier

Journal des décisions d'architecture et de conception.

---

## D-001 : Montants en millimes (2026-10-22)
**Contexte** : En Tunisie le TND se divise en 1000 millimes.
**Décision** : Tous les montants sont stockés en **entiers (millimes)** en base de données.
**Affichage** : `montant / 1000` avec 3 décimales (formatMillimes dans utils.ts).
**Raison** : Éviter les erreurs d'arrondi des flottants dans les calculs financiers.

## D-002 : Stock calculé dynamiquement (2026-10-22)
**Contexte** : Le stock pourrait être un champ dénormalisé ou calculé.
**Décision** : Le stock est calculé en agrégeant les `MouvementStock` (∑entrées − ∑sorties).
**Raison** : Source unique de vérité, traçabilité complète, pas de désynchronisation.
**Compromis** : Requêtes plus lourdes → contourné par indexes sur articleId et type.

## D-003 : Suppression logique (2026-10-22)
**Contexte** : Les utilisateurs peuvent faire des erreurs. Les données historiques sont critiques.
**Décision** : `deletedAt: DateTime?` sur Client, Commande, OF, Facture, Article, Fournisseur.
**Raison** : Préserver l'intégrité référentielle et l'audit trail.

## D-004 : Numérotation atomique (2026-10-22)
**Contexte** : Les numéros de facture doivent être séquentiels sans trou (obligation légale TN).
**Décision** : Table `Sequence` avec transaction SQL atomique : `SELECT ... FOR UPDATE` puis incrément.
**Format** : `TYPE-ANNÉE-SEQ` (FA-2026-0001, CMD-2026-0002, etc.)

## D-005 : Auth JWT avec rôles (2026-10-22)
**Contexte** : Multi-utilisateurs avec permissions différentes.
**Décision** : Auth.js v5 avec stratégie JWT. Le rôle est injecté dans le token JWT via callbacks.
**Raison** : Pas de requête DB à chaque requête, rôle disponible côté client ET serveur.

## D-006 : PostgreSQL via Supabase (2026-10-22)
**Contexte** : Base de données hébergée nécessaire pour la production.
**Décision** : Supabase (PostgreSQL) comme DB, Prisma comme ORM.
**Raison** : Tier gratuit généreux (500 MB), compatible Prisma, PostgreSQL standard.

## D-007 : CSS custom au lieu de shadcn/ui composants (2026-10-22)
**Contexte** : L'application nécessite un design sur-mesure fidèle aux maquettes.
**Décision** : Design system en CSS vanilla dans globals.css, composants React natifs.
**Raison** : Contrôle total sur le rendu, pas de dépendance supplémentaire, plus léger.
