"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import {
  getProduitFini,
  createVariante,
  deleteVariante,
  ajusterStockVariante,
} from "@/actions/commerce/catalogue";
import { DepotStock } from "@prisma/client";

function formatTnd(millimes: number | undefined): string {
  if (millimes === undefined) return "—";
  return `${(millimes / 1000).toFixed(3)} TND`;
}

export default function ProduitFiniDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [produit, setProduit] = useState<any>(null);
  const [canViewCosts, setCanViewCosts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal variante
  const [showVarModal, setShowVarModal] = useState(false);
  const [varForm, setVarForm] = useState({
    sku: "",
    taille: "M",
    couleur: "Noir",
    depot: DepotStock.ATELIER as DepotStock,
    seuilAlerte: "2",
    stockInitial: "0",
  });

  // Modal ajustement stock
  const [adjustTarget, setAdjustTarget] = useState<any>(null);
  const [adjustForm, setAdjustForm] = useState({
    type: "AJUSTEMENT_INVENTAIRE" as "AJUSTEMENT_INVENTAIRE" | "REBUT_DEGRADATION",
    quantiteDelta: "1",
    motif: "",
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getProduitFini(id);
    if (!res.success) {
      setError(res.error);
      setProduit(null);
    } else {
      setProduit(res.data);
      setCanViewCosts(res.canViewCosts);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateVariante(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await createVariante({
      produitFiniId: id,
      sku: varForm.sku.trim(),
      taille: varForm.taille.trim(),
      couleur: varForm.couleur.trim(),
      depot: varForm.depot,
      seuilAlerte: parseInt(varForm.seuilAlerte || "2", 10),
      stockInitial: parseInt(varForm.stockInitial || "0", 10),
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setShowVarModal(false);
    loadData();
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    setError("");
    const res = await ajusterStockVariante({
      varianteId: adjustTarget.id,
      type: adjustForm.type,
      quantiteDelta: parseInt(adjustForm.quantiteDelta || "0", 10),
      motif: adjustForm.motif.trim(),
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setAdjustTarget(null);
    setAdjustForm({
      type: "AJUSTEMENT_INVENTAIRE",
      quantiteDelta: "1",
      motif: "",
    });
    loadData();
  }

  async function handleDeleteVariante(varId: string, sku: string) {
    if (!confirm(`Supprimer la variante ${sku} ?`)) return;
    const res = await deleteVariante(varId);
    if (!res.success) {
      setError(res.error);
      return;
    }
    loadData();
  }

  if (loading) {
    return (
      <>
        <Topbar title="Fiche Produit Fini" />
        <div className="page-content">Chargement...</div>
      </>
    );
  }

  if (!produit) {
    return (
      <>
        <Topbar title="Produit introuvable" />
        <div className="page-content">
          <div className="card">
            <p>{error || "Ce produit n'existe pas."}</p>
            <Link href="/commerce/catalogue" className="btn btn-secondary">
              Retour au catalogue
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <Topbar
        title={produit.nom}
        subtitle={`Référence ${produit.reference} ${
          produit.collection ? `• ${produit.collection}` : ""
        }`}
      />
      <div className="page-content">
        <div className="flex items-center justify-between" style={{ marginBottom: "16px" }}>
          <Link href="/commerce/catalogue" className="btn btn-secondary btn-sm">
            ← Retour au catalogue
          </Link>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              const refClean = produit.reference.toUpperCase();
              setVarForm({
                sku: `${refClean}-NOIR-M`,
                taille: produit.typeGrilleTailles === "CHIFFRES" ? "38" : "M",
                couleur: "Noir",
                depot: DepotStock.ATELIER,
                seuilAlerte: "2",
                stockInitial: "0",
              });
              setShowVarModal(true);
            }}
          >
            + Ajouter une variante
          </button>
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

        {/* Résumé financier */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div className="kpi-card">
            <div className="kpi-label">Prix de vente TTC</div>
            <div className="kpi-value">{formatTnd(produit.prixVenteTtc)}</div>
          </div>
          {canViewCosts && (
            <>
              <div className="kpi-card">
                <div className="kpi-label">Coût de revient est.</div>
                <div className="kpi-value">
                  {formatTnd(produit.coutRevientEstime)}
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Marge unitaire est.</div>
                <div className="kpi-value" style={{ color: "#15803D" }}>
                  {formatTnd(
                    (produit.prixVenteTtc ?? 0) - (produit.coutRevientEstime ?? 0)
                  )}
                </div>
              </div>
            </>
          )}
          <div className="kpi-card">
            <div className="kpi-label">Variantes actives</div>
            <div className="kpi-value">{produit.variantes.length}</div>
          </div>
        </div>

        {/* Variantes */}
        <div className="card" style={{ marginBottom: "20px" }}>
          <div className="section-header">
            <h3 className="section-title">Variantes (Tailles & Couleurs)</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Taille</th>
                  <th>Couleur</th>
                  <th>Dépôt</th>
                  <th>Stock Disponible</th>
                  <th>Seuil Alerte</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {produit.variantes.map((v: any) => (
                  <tr key={v.id}>
                    <td style={{ fontFamily: "monospace", fontWeight: 600 }}>
                      {v.sku}
                    </td>
                    <td>
                      <span className="badge badge-gray">{v.taille}</span>
                    </td>
                    <td>{v.couleur}</td>
                    <td>{v.depot}</td>
                    <td>
                      <span
                        className={`badge ${
                          v.stockDisponible === 0
                            ? "badge-red"
                            : v.estEnAlerte
                            ? "badge-orange"
                            : "badge-green"
                        }`}
                      >
                        {v.stockDisponible} pcs
                      </span>
                    </td>
                    <td>{v.seuilAlerte}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setAdjustTarget(v);
                            setAdjustForm({
                              type: "AJUSTEMENT_INVENTAIRE",
                              quantiteDelta: "1",
                              motif: "",
                            });
                          }}
                        >
                          Ajuster stock
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: "#B91C1C" }}
                          onClick={() => handleDeleteVariante(v.id, v.sku)}
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Historique mouvements */}
        <div className="card">
          <div className="section-header">
            <h3 className="section-title">Derniers mouvements de stock</h3>
          </div>
          {produit.mouvements.length === 0 ? (
            <div style={{ padding: "16px", color: "#78716C" }}>
              Aucun mouvement enregistré pour ce modèle.
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Variante</th>
                    <th>Type</th>
                    <th>Quantité</th>
                    <th>Stock avant</th>
                    <th>Référence / Motif</th>
                    <th>Par</th>
                  </tr>
                </thead>
                <tbody>
                  {produit.mouvements.map((m: any) => (
                    <tr key={m.id}>
                      <td>{new Date(m.createdAt).toLocaleString("fr-TN")}</td>
                      <td style={{ fontFamily: "monospace" }}>
                        {m.variante?.sku}
                      </td>
                      <td>
                        <span className="badge badge-blue">{m.type}</span>
                      </td>
                      <td
                        style={{
                          fontWeight: 600,
                          color: m.quantite >= 0 ? "#15803D" : "#B91C1C",
                        }}
                      >
                        {m.quantite > 0 ? `+${m.quantite}` : m.quantite}
                      </td>
                      <td>{m.quantiteAvant}</td>
                      <td>
                        {m.referenceDoc ? `${m.referenceDoc} — ` : ""}
                        {m.motif || "—"}
                      </td>
                      <td>{m.user?.name || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Modal Ajouter Variante */}
      {showVarModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Ajouter une variante</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowVarModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateVariante}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Code SKU *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    value={varForm.sku}
                    onChange={(e) =>
                      setVarForm({ ...varForm, sku: e.target.value })
                    }
                  />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Taille *</label>
                    <input
                      type="text"
                      className="form-input"
                      required
                      value={varForm.taille}
                      onChange={(e) =>
                        setVarForm({ ...varForm, taille: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Couleur *</label>
                    <input
                      type="text"
                      className="form-input"
                      required
                      value={varForm.couleur}
                      onChange={(e) =>
                        setVarForm({ ...varForm, couleur: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Dépôt</label>
                    <select
                      className="form-select"
                      value={varForm.depot}
                      onChange={(e) =>
                        setVarForm({
                          ...varForm,
                          depot: e.target.value as DepotStock,
                        })
                      }
                    >
                      <option value={DepotStock.ATELIER}>ATELIER</option>
                      <option value={DepotStock.BOUTIQUE}>BOUTIQUE</option>
                      <option value={DepotStock.RESERVE_WEB}>RESERVE_WEB</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Seuil alerte</label>
                    <input
                      type="number"
                      min="0"
                      className="form-input"
                      value={varForm.seuilAlerte}
                      onChange={(e) =>
                        setVarForm({ ...varForm, seuilAlerte: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Stock initial</label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    value={varForm.stockInitial}
                    onChange={(e) =>
                      setVarForm({ ...varForm, stockInitial: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowVarModal(false)}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Ajout..." : "Ajouter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ajuster Stock */}
      {adjustTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">
                Ajuster le stock — {adjustTarget.sku}
              </h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setAdjustTarget(null)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAdjustStock}>
              <div className="modal-body">
                <p style={{ marginBottom: "12px", fontSize: "13px" }}>
                  Stock actuel :{" "}
                  <strong>{adjustTarget.stockDisponible} pcs</strong>
                </p>
                <div className="form-group">
                  <label className="form-label">Type de mouvement</label>
                  <select
                    className="form-select"
                    value={adjustForm.type}
                    onChange={(e) =>
                      setAdjustForm({
                        ...adjustForm,
                        type: e.target.value as
                          | "AJUSTEMENT_INVENTAIRE"
                          | "REBUT_DEGRADATION",
                      })
                    }
                  >
                    <option value="AJUSTEMENT_INVENTAIRE">
                      Ajustement inventaire (+/-)
                    </option>
                    <option value="REBUT_DEGRADATION">
                      Rebut / Dégradation (-)
                    </option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Quantité (négatif pour retirer)
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    required
                    value={adjustForm.quantiteDelta}
                    onChange={(e) =>
                      setAdjustForm({
                        ...adjustForm,
                        quantiteDelta: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Motif *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder="Inventaire physique / Pièce tachée..."
                    value={adjustForm.motif}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, motif: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAdjustTarget(null)}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Validation..." : "Valider"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
