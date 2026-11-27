"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { TypeRetourCommerce, DestinationPieceRetour } from "@prisma/client";
import { getVentes, getVente } from "@/actions/commerce/ventes";
import { getVariantesProduitsFinis } from "@/actions/commerce/production-passerelle";
import { createRetour } from "@/actions/commerce/retours";

function NouveauRetourForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialVenteId = searchParams.get("venteId") || "";

  const [ventes, setVentes] = useState<any[]>([]);
  const [variantes, setVariantes] = useState<any[]>([]);
  const [selectedVente, setSelectedVente] = useState<any>(null);
  const [venteId, setVenteId] = useState(initialVenteId);
  const [typeRetour, setTypeRetour] = useState<TypeRetourCommerce>(
    TypeRetourCommerce.ECHANGE_TAILLE
  );
  const [varianteRetourId, setVarianteRetourId] = useState("");
  const [quantite, setQuantite] = useState(1);
  const [destination, setDestination] = useState<DestinationPieceRetour>(
    DestinationPieceRetour.REMIS_EN_STOCK
  );
  const [varianteEchangeId, setVarianteEchangeId] = useState("");
  const [motifDetaille, setMotifDetaille] = useState("");
  const [fraisRetourTnd, setFraisRetourTnd] = useState("0");
  const [montantRembourseTnd, setMontantRembourseTnd] = useState("0");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      getVentes({ pageSize: 50 }),
      getVariantesProduitsFinis(),
    ]).then(([vRes, varRes]) => {
      if (vRes.success) setVentes(vRes.data);
      if (varRes.success) setVariantes(varRes.data);
    });
  }, []);

  useEffect(() => {
    if (!venteId) {
      setSelectedVente(null);
      return;
    }
    getVente(venteId).then((res) => {
      if (res.success) {
        setSelectedVente(res.data);
        if (res.data.lignes.length > 0) {
          setVarianteRetourId(res.data.lignes[0].varianteId);
          setQuantite(res.data.lignes[0].quantite);
        }
      }
    });
  }, [venteId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!venteId || !varianteRetourId) {
      setError("Sélectionnez une vente et l'article retourné.");
      return;
    }
    setSaving(true);
    setError("");

    const res = await createRetour({
      venteId,
      typeRetour,
      motifDetaille: motifDetaille.trim() || null,
      montantRembourse: Math.round((parseFloat(montantRembourseTnd) || 0) * 1000),
      fraisRetourPerdus: Math.round((parseFloat(fraisRetourTnd) || 0) * 1000),
      varianteEchangeId:
        typeRetour === TypeRetourCommerce.ECHANGE_TAILLE
          ? varianteEchangeId || null
          : null,
      lignes: [
        {
          varianteId: varianteRetourId,
          quantite: Number(quantite),
          destination,
        },
      ],
    });

    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }

    router.push(`/commerce/retours/${res.data.id}`);
  }

  return (
    <div className="page-content">
      <div style={{ marginBottom: "16px" }}>
        <Link href="/commerce/retours" className="btn btn-secondary btn-sm">
          ← Retour à la liste
        </Link>
      </div>

      {error && (
        <div
          className="card"
          style={{
            background: "#FEF2F2",
            borderColor: "#FCA5A5",
            color: "#B91C1C",
            marginBottom: "16px",
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card" style={{ maxWidth: "760px" }}>
        <div className="section-header">
          <h3 className="section-title">Enregistrer un retour ou échange</h3>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Vente d&apos;origine *</label>
            <select
              className="form-select"
              required
              value={venteId}
              onChange={(e) => setVenteId(e.target.value)}
            >
              <option value="">Sélectionner une vente…</option>
              {ventes.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.numero} — {v.client?.nom || v.nomContactDirect || "Comptoir"}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Type de retour *</label>
            <select
              className="form-select"
              value={typeRetour}
              onChange={(e) => setTypeRetour(e.target.value as TypeRetourCommerce)}
            >
              <option value={TypeRetourCommerce.ECHANGE_TAILLE}>
                Échange de taille
              </option>
              <option value={TypeRetourCommerce.COLIS_REFUSE_NPAI}>
                Colis refusé / NPAI
              </option>
              <option value={TypeRetourCommerce.RETOUCHE_COUTURE}>
                Retouche couture
              </option>
              <option value={TypeRetourCommerce.REMBOURSEMENT_DEFAUT}>
                Défaut / Remboursement
              </option>
              <option value={TypeRetourCommerce.CHANGEMENT_AVIS}>
                Changement d&apos;avis
              </option>
            </select>
          </div>
        </div>

        {selectedVente && (
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Article retourné *</label>
              <select
                className="form-select"
                required
                value={varianteRetourId}
                onChange={(e) => setVarianteRetourId(e.target.value)}
              >
                {selectedVente.lignes.map((l: any) => (
                  <option key={l.id} value={l.varianteId}>
                    {l.variante?.produitFini?.nom} — {l.variante?.taille} /{" "}
                    {l.variante?.couleur} (Qté vendue: {l.quantite})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Quantité retournée *</label>
              <input
                type="number"
                min={1}
                className="form-input"
                required
                value={quantite}
                onChange={(e) => setQuantite(Number(e.target.value))}
              />
            </div>
          </div>
        )}

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Destination de la pièce retournée</label>
            <select
              className="form-select"
              value={destination}
              onChange={(e) =>
                setDestination(e.target.value as DestinationPieceRetour)
              }
            >
              <option value={DestinationPieceRetour.REMIS_EN_STOCK}>
                Remis en stock disponible (+stock)
              </option>
              <option value={DestinationPieceRetour.RETOUCHE_ATELIER}>
                Envoyé en retouche atelier
              </option>
              <option value={DestinationPieceRetour.DEFFECTUEUX_PERTE}>
                Défectueux / Perte sèche
              </option>
            </select>
          </div>

          {typeRetour === TypeRetourCommerce.ECHANGE_TAILLE && (
            <div className="form-group">
              <label className="form-label">
                Nouvelle taille / variante remise (-stock) *
              </label>
              <select
                className="form-select"
                required
                value={varianteEchangeId}
                onChange={(e) => setVarianteEchangeId(e.target.value)}
              >
                <option value="">Sélectionner la nouvelle variante…</option>
                {variantes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.produitFini.nom} — {v.taille} / {v.couleur} [Dispo:{" "}
                    {v.stockDisponible}]
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Frais de retour perdus (TND)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              className="form-input"
              value={fraisRetourTnd}
              onChange={(e) => setFraisRetourTnd(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Montant remboursé cliente (TND)</label>
            <input
              type="number"
              step="0.001"
              min="0"
              className="form-input"
              value={montantRembourseTnd}
              onChange={(e) => setMontantRembourseTnd(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Motif détaillé</label>
          <input
            type="text"
            className="form-input"
            placeholder="Ex: Cliente préfère la taille 40"
            value={motifDetaille}
            onChange={(e) => setMotifDetaille(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Traitement atomique..." : "Valider le retour / échange"}
        </button>
      </form>
    </div>
  );
}

export default function NouveauRetourPage() {
  return (
    <>
      <Topbar
        title="Nouveau Retour / Échange"
        subtitle="Réintégration stock et échange de taille atomique"
      />
      <Suspense fallback={<div className="page-content">Chargement...</div>}>
        <NouveauRetourForm />
      </Suspense>
    </>
  );
}
