"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { StatutLivraison } from "@prisma/client";
import {
  getVente,
  updateLivraison,
  marquerCodReverse,
  marquerColisRefuse,
} from "@/actions/commerce/ventes";

function formatTnd(millimes: number | undefined): string {
  if (millimes === undefined) return "—";
  return `${(millimes / 1000).toFixed(3)} TND`;
}

export default function VenteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [vente, setVente] = useState<any>(null);
  const [canViewCosts, setCanViewCosts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Livraison form
  const [livForm, setLivForm] = useState({
    transporteur: "",
    numeroSuiviColis: "",
    statutLivraison: StatutLivraison.A_EXPEDIER as StatutLivraison,
    coutLivraisonReelTnd: "0",
  });

  // COD modal
  const [showCodModal, setShowCodModal] = useState(false);
  const [codForm, setCodForm] = useState({
    montantNetTnd: "",
    referenceBordereauCod: "",
  });

  // Colis refusé modal
  const [showRefusModal, setShowRefusModal] = useState(false);
  const [fraisRetourTnd, setFraisRetourTnd] = useState("8.000");

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getVente(id);
    if (!res.success) {
      setError(res.error);
      setVente(null);
    } else {
      setVente(res.data);
      setCanViewCosts(res.canViewCosts);
      setLivForm({
        transporteur: res.data.transporteur || "Aramex",
        numeroSuiviColis: res.data.numeroSuiviColis || "",
        statutLivraison: res.data.statutLivraison,
        coutLivraisonReelTnd: ((res.data.coutLivraisonReel ?? 0) / 1000).toFixed(3),
      });
      setCodForm({
        montantNetTnd: ((res.data.montantTotalClient ?? 0) / 1000).toFixed(3),
        referenceBordereauCod: "",
      });
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUpdateLivraison(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await updateLivraison(id, {
      transporteur: livForm.transporteur || null,
      numeroSuiviColis: livForm.numeroSuiviColis || null,
      statutLivraison: livForm.statutLivraison,
      coutLivraisonReel: canViewCosts
        ? Math.round((parseFloat(livForm.coutLivraisonReelTnd) || 0) * 1000)
        : undefined,
    });
    setSaving(false);
    if (!res.success) setError(res.error);
    else loadData();
  }

  async function handleCodSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await marquerCodReverse(id, {
      montantNetReverseCod: Math.round((parseFloat(codForm.montantNetTnd) || 0) * 1000),
      referenceBordereauCod: codForm.referenceBordereauCod.trim(),
    });
    setSaving(false);
    if (!res.success) setError(res.error);
    else {
      setShowCodModal(false);
      loadData();
    }
  }

  async function handleRefusSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await marquerColisRefuse(id, {
      fraisRetourPerdus: Math.round((parseFloat(fraisRetourTnd) || 0) * 1000),
    });
    setSaving(false);
    if (!res.success) setError(res.error);
    else {
      setShowRefusModal(false);
      loadData();
    }
  }

  if (loading) {
    return (
      <>
        <Topbar title="Fiche Vente" />
        <div className="page-content">Chargement...</div>
      </>
    );
  }

  if (!vente) {
    return (
      <>
        <Topbar title="Vente introuvable" />
        <div className="page-content">
          <div className="card">
            <p>{error || "Vente introuvable."}</p>
            <Link href="/commerce/ventes" className="btn btn-secondary">
              Retour aux ventes
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Topbar
        title={`Vente ${vente.numero}`}
        subtitle={`Canal : ${vente.canal} • ${new Date(vente.dateVente).toLocaleString("fr-TN")}`}
      />
      <div className="page-content">
        <div
          className="flex items-center justify-between gap-3"
          style={{ marginBottom: "16px", flexWrap: "wrap" }}
        >
          <Link href="/commerce/ventes" className="btn btn-secondary btn-sm">
            ← Retour aux ventes
          </Link>
          <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
            <a
              href={`/api/pdf/bon-livraison/${vente.id}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
            >
              Télécharger Bon de Livraison PDF
            </a>
            <Link
              href={`/commerce/retours/nouveau?venteId=${vente.id}`}
              className="btn btn-secondary btn-sm"
            >
              Déclarer Retour / Échange
            </Link>
            {vente.statutLivraison !== "NON_LIVRABLE" &&
              vente.statutLivraison !== "RETOURNE_REFUSE" && (
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ color: "#B91C1C" }}
                  onClick={() => setShowRefusModal(true)}
                >
                  Colis Refusé (NPAI)
                </button>
              )}
          </div>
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

        {/* KPIs Vente */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div className="kpi-card">
            <div className="kpi-label">Total Client</div>
            <div className="kpi-value">{formatTnd(vente.montantTotalClient)}</div>
          </div>
          {canViewCosts && (
            <>
              <div className="kpi-card">
                <div className="kpi-label">Coût Revient Articles</div>
                <div className="kpi-value">
                  {formatTnd(vente.coutRevientArticles)}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Bénéfice Net Réel</div>
                <div
                  className="kpi-value"
                  style={{
                    color: (vente.beneficeNetReel ?? 0) >= 0 ? "#15803D" : "#B91C1C",
                  }}
                >
                  {formatTnd(vente.beneficeNetReel)}
                </div>
              </div>
            </>
          )}
          <div className="kpi-card">
            <div className="kpi-label">Statut COD</div>
            <div style={{ marginTop: "6px" }}>
              <span className="badge badge-blue">{vente.statutCod}</span>
            </div>
            {canViewCosts && vente.statutCod === "A_ENCAISSER_TRANSPORTEUR" && (
              <button
                className="btn btn-primary btn-sm"
                style={{ marginTop: "8px" }}
                onClick={() => setShowCodModal(true)}
              >
                Marquer COD reversé
              </button>
            )}
          </div>
        </div>

        <div className="grid-2" style={{ gap: "20px", alignItems: "start" }}>
          {/* Infos Cliente & Articles */}
          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Cliente & Articles</h3>
            </div>
            <div style={{ marginBottom: "16px", fontSize: "14px" }}>
              <div>
                <strong>Cliente :</strong>{" "}
                {vente.client?.nom || vente.nomContactDirect || "Comptoir"}
              </div>
              {vente.handleSocial && (
                <div>
                  <strong>Réseau social :</strong> {vente.handleSocial}
                </div>
              )}
              {(vente.telephoneContact || vente.client?.telephone) && (
                <div>
                  <strong>Téléphone :</strong>{" "}
                  {vente.telephoneContact || vente.client?.telephone}
                </div>
              )}
              {(vente.adresseLivraison || vente.villeLivraison) && (
                <div>
                  <strong>Adresse :</strong>{" "}
                  {[vente.adresseLivraison, vente.villeLivraison]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              )}
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Article</th>
                    <th>Qté</th>
                    <th>PU</th>
                    <th>Total Net</th>
                    {canViewCosts && <th>Marge</th>}
                  </tr>
                </thead>
                <tbody>
                  {vente.lignes.map((l: any) => (
                    <tr key={l.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>
                          {l.variante?.produitFini?.nom}
                        </div>
                        <div style={{ fontSize: "11px", color: "#78716C" }}>
                          {l.variante?.sku} ({l.variante?.taille} /{" "}
                          {l.variante?.couleur})
                        </div>
                      </td>
                      <td>{l.quantite}</td>
                      <td>{formatTnd(l.prixUnitaireVente)}</td>
                      <td style={{ fontWeight: 600 }}>{formatTnd(l.totalLigneNet)}</td>
                      {canViewCosts && (
                        <td style={{ color: "#15803D" }}>
                          {formatTnd(l.margeLigne)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Suivi Livraison */}
          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Suivi Livraison & Transporteur</h3>
            </div>
            <form onSubmit={handleUpdateLivraison}>
              <div className="form-group">
                <label className="form-label">Statut livraison</label>
                <select
                  className="form-select"
                  value={livForm.statutLivraison}
                  onChange={(e) =>
                    setLivForm({
                      ...livForm,
                      statutLivraison: e.target.value as StatutLivraison,
                    })
                  }
                >
                  <option value={StatutLivraison.NON_LIVRABLE}>
                    Retrait sur place / Comptoir
                  </option>
                  <option value={StatutLivraison.A_EXPEDIER}>À expédier</option>
                  <option value={StatutLivraison.EXPEDIE}>Expédié</option>
                  <option value={StatutLivraison.EN_COURS}>
                    En cours de livraison
                  </option>
                  <option value={StatutLivraison.LIVRE}>Livré</option>
                  <option value={StatutLivraison.RETOURNE_REFUSE}>
                    Retourné / Refusé
                  </option>
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Transporteur</label>
                  <input
                    type="text"
                    className="form-input"
                    value={livForm.transporteur}
                    onChange={(e) =>
                      setLivForm({ ...livForm, transporteur: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">N° Suivi (Tracking)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ARX-123456"
                    value={livForm.numeroSuiviColis}
                    onChange={(e) =>
                      setLivForm({ ...livForm, numeroSuiviColis: e.target.value })
                    }
                  />
                </div>
              </div>
              {canViewCosts && (
                <div className="form-group">
                  <label className="form-label">
                    Coût réel facturé par le transporteur (TND)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    className="form-input"
                    value={livForm.coutLivraisonReelTnd}
                    onChange={(e) =>
                      setLivForm({
                        ...livForm,
                        coutLivraisonReelTnd: e.target.value,
                      })
                    }
                  />
                </div>
              )}
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Mise à jour..." : "Mettre à jour la livraison"}
              </button>
            </form>

            {vente.referenceBordereauCod && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "12px",
                  background: "#F0FDF4",
                  borderRadius: "8px",
                  fontSize: "13px",
                }}
              >
                <strong>COD Reversé :</strong> Bordereau{" "}
                {vente.referenceBordereauCod} — Net viré :{" "}
                {formatTnd(vente.montantNetReverseCod)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal COD Reversé */}
      {showCodModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Rapprochement Virement COD</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCodModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCodSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Référence bordereau *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder="BORD-2026-W47"
                    value={codForm.referenceBordereauCod}
                    onChange={(e) =>
                      setCodForm({
                        ...codForm,
                        referenceBordereauCod: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Montant net viré par le transporteur (TND) *
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    className="form-input"
                    required
                    value={codForm.montantNetTnd}
                    onChange={(e) =>
                      setCodForm({ ...codForm, montantNetTnd: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCodModal(false)}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  Valider le virement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Colis Refusé */}
      {showRefusModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Déclarer un Colis Refusé (NPAI)</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowRefusModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleRefusSubmit}>
              <div className="modal-body">
                <p style={{ fontSize: "13px", marginBottom: "12px" }}>
                  Les pièces de cette vente seront automatiquement réintégrées en
                  stock disponible et le statut COD passera à{" "}
                  <strong>PERDU_COLIS_REFUSE</strong>.
                </p>
                <div className="form-group">
                  <label className="form-label">
                    Frais de retour perdus facturés par le livreur (TND)
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    className="form-input"
                    value={fraisRetourTnd}
                    onChange={(e) => setFraisRetourTnd(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowRefusModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ background: "#B91C1C" }}
                  disabled={saving}
                >
                  Confirmer le refus & réintégrer stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
