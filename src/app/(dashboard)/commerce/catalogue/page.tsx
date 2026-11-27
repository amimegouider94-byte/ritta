"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import {
  getProduitsFinis,
  createProduitFini,
  deleteProduitFini,
} from "@/actions/commerce/catalogue";

function formatTnd(millimes: number | undefined): string {
  if (millimes === undefined) return "—";
  return `${(millimes / 1000).toFixed(3)} TND`;
}

const TAILLES_LETTRES = ["XS", "S", "M", "L", "XL", "XXL", "Unique"];
const TAILLES_CHIFFRES = ["36", "38", "40", "42", "44", "46", "48"];

export default function CataloguePage() {
  const [produits, setProduits] = useState<any[]>([]);
  const [canViewCosts, setCanViewCosts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("ALL");
  const [error, setError] = useState("");

  // Modal nouveau produit
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    reference: "",
    nom: "",
    collection: "",
    description: "",
    prixVenteTnd: "",
    coutMatiereTnd: "0",
    coutMoTnd: "0",
    fraisAccessoiresTnd: "0",
    typeGrilleTailles: "LETTRES" as "LETTRES" | "CHIFFRES",
    couleurInitiale: "Noir",
    taillesSelectionnees: ["S", "M", "L"] as string[],
    stockInitialParTaille: "0",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await getProduitsFinis({
      search: search || undefined,
      collection: collectionFilter,
    });
    if (!res.success) {
      setError(res.error);
      setProduits([]);
    } else {
      setProduits(res.data);
      setCanViewCosts(res.canViewCosts);
    }
    setLoading(false);
  }, [search, collectionFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const collections = Array.from(
    new Set(produits.map((p) => p.collection).filter(Boolean))
  ) as string[];

  const totalStockGlobal = produits.reduce((s, p) => s + (p.stockTotal || 0), 0);
  const alertesCount = produits.reduce(
    (s, p) => s + p.variantes.filter((v: any) => v.estEnAlerte).length,
    0
  );

  function toggleTaille(t: string) {
    setForm((prev) => ({
      ...prev,
      taillesSelectionnees: prev.taillesSelectionnees.includes(t)
        ? prev.taillesSelectionnees.filter((x) => x !== t)
        : [...prev.taillesSelectionnees, t],
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const prixVenteTtc = Math.round((parseFloat(form.prixVenteTnd) || 0) * 1000);
    const coutMatiereEstime = Math.round((parseFloat(form.coutMatiereTnd) || 0) * 1000);
    const coutMoFixeMillimes = Math.round((parseFloat(form.coutMoTnd) || 0) * 1000);
    const fraisAccessoires = Math.round((parseFloat(form.fraisAccessoiresTnd) || 0) * 1000);
    const stockInit = Math.max(0, parseInt(form.stockInitialParTaille || "0", 10) || 0);

    const refClean = form.reference.trim().toUpperCase().replace(/\s+/g, "-");
    const colClean = (form.couleurInitiale.trim() || "UNIQ")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6);

    const variantesInitiales = form.taillesSelectionnees.map((t) => ({
      sku: `${refClean}-${colClean}-${t.toUpperCase()}`,
      taille: t,
      couleur: form.couleurInitiale.trim() || "Standard",
      depot: "ATELIER" as const,
      seuilAlerte: 2,
      stockInitial: stockInit,
    }));

    const res = await createProduitFini({
      reference: form.reference.trim(),
      nom: form.nom.trim(),
      collection: form.collection.trim() || null,
      description: form.description.trim() || null,
      prixVenteTtc,
      coutMatiereEstime,
      coutMoFixeMillimes,
      fraisAccessoires,
      typeGrilleTailles: form.typeGrilleTailles,
      actif: true,
      variantesInitiales,
    });

    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }

    setShowModal(false);
    setForm({
      reference: "",
      nom: "",
      collection: "",
      description: "",
      prixVenteTnd: "",
      coutMatiereTnd: "0",
      coutMoTnd: "0",
      fraisAccessoiresTnd: "0",
      typeGrilleTailles: "LETTRES",
      couleurInitiale: "Noir",
      taillesSelectionnees: ["S", "M", "L"],
      stockInitialParTaille: "0",
    });
    loadData();
  }

  async function handleDelete(id: string, nom: string) {
    if (!confirm(`Supprimer le modèle "${nom}" du catalogue ?`)) return;
    const res = await deleteProduitFini(id);
    if (!res.success) {
      setError(res.error);
      return;
    }
    loadData();
  }

  const grilleOptions =
    form.typeGrilleTailles === "LETTRES" ? TAILLES_LETTRES : TAILLES_CHIFFRES;

  return (
    <>
      <Topbar
        title="Catalogue Produits Finis"
        subtitle="Modèles, variantes taille/couleur et disponibilité en stock"
      />
      <div className="page-content">
        {/* KPIs rapides */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div className="kpi-card">
            <div className="kpi-label">Modèles au catalogue</div>
            <div className="kpi-value">{produits.length}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Pièces en stock total</div>
            <div className="kpi-value">{totalStockGlobal}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Variantes en alerte</div>
            <div
              className="kpi-value"
              style={{ color: alertesCount > 0 ? "#B45309" : "#15803D" }}
            >
              {alertesCount}
            </div>
          </div>
        </div>

        {/* Barre d'actions et filtres */}
        <div className="card" style={{ marginBottom: "20px" }}>
          <div
            className="flex items-center justify-between gap-3"
            style={{ flexWrap: "wrap" }}
          >
            <div className="flex items-center gap-3" style={{ flexWrap: "wrap", flex: 1 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Rechercher par nom, référence, SKU, couleur..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ maxWidth: "320px" }}
              />
              <select
                className="form-select"
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                style={{ maxWidth: "200px" }}
              >
                <option value="ALL">Toutes les collections</option>
                {collections.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              className="btn btn-primary"
              onClick={() => setShowModal(true)}
            >
              + Nouveau produit fini
            </button>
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

        {/* Liste des produits */}
        <div className="card">
          {loading ? (
            <div style={{ padding: "32px", textAlign: "center", color: "#78716C" }}>
              Chargement du catalogue...
            </div>
          ) : produits.length === 0 ? (
            <div className="empty-state">
              <p>Aucun produit fini trouvé.</p>
              <button
                className="btn btn-primary"
                onClick={() => setShowModal(true)}
                style={{ marginTop: "12px" }}
              >
                Créer le premier modèle
              </button>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Référence & Modèle</th>
                    <th>Collection</th>
                    <th>Prix Vente TTC</th>
                    {canViewCosts && <th>Coût Revient</th>}
                    {canViewCosts && <th>Marge Est.</th>}
                    <th>Matrice Tailles / Stock</th>
                    <th>Stock Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {produits.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.nom}</div>
                        <div style={{ fontSize: "12px", color: "#78716C" }}>
                          {p.reference}
                        </div>
                      </td>
                      <td>
                        {p.collection ? (
                          <span className="badge badge-brand">{p.collection}</span>
                        ) : (
                          <span style={{ color: "#A8A29E" }}>—</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatTnd(p.prixVenteTtc)}</td>
                      {canViewCosts && <td>{formatTnd(p.coutRevientEstime)}</td>}
                      {canViewCosts && (
                        <td
                          style={{
                            fontWeight: 600,
                            color: (p.margeEstimee ?? 0) >= 0 ? "#15803D" : "#B91C1C",
                          }}
                        >
                          {formatTnd(p.margeEstimee)}
                        </td>
                      )}
                      <td>
                        <div className="flex items-center gap-1" style={{ flexWrap: "wrap" }}>
                          {p.variantes.length === 0 ? (
                            <span style={{ fontSize: "12px", color: "#A8A29E" }}>
                              Aucune variante
                            </span>
                          ) : (
                            p.variantes.map((v: any) => (
                              <span
                                key={v.id}
                                className={`badge ${
                                  v.stockDisponible === 0
                                    ? "badge-red"
                                    : v.estEnAlerte
                                    ? "badge-orange"
                                    : "badge-green"
                                }`}
                                title={`${v.sku} (${v.couleur})`}
                              >
                                {v.taille} {v.couleur.slice(0, 4)}: {v.stockDisponible}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            p.stockTotal > 0 ? "badge-blue" : "badge-red"
                          }`}
                        >
                          {p.stockTotal} pcs
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/commerce/catalogue/${p.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            Détails & Stock
                          </Link>
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ color: "#B91C1C" }}
                            onClick={() => handleDelete(p.id, p.nom)}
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
          )}
        </div>
      </div>

      {/* Modal Nouveau Produit Fini */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: "680px" }}>
            <div className="modal-header">
              <h3 className="modal-title">Nouveau Produit Fini</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Référence *</label>
                    <input
                      type="text"
                      className="form-input"
                      required
                      placeholder="PF-ROBE-JASMINE"
                      value={form.reference}
                      onChange={(e) =>
                        setForm({ ...form, reference: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nom du modèle *</label>
                    <input
                      type="text"
                      className="form-input"
                      required
                      placeholder="Robe Jasmine en Soie"
                      value={form.nom}
                      onChange={(e) => setForm({ ...form, nom: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Collection</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Printemps 2026"
                      value={form.collection}
                      onChange={(e) =>
                        setForm({ ...form, collection: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Prix de vente TTC (TND) *</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      className="form-input"
                      required
                      placeholder="180.000"
                      value={form.prixVenteTnd}
                      onChange={(e) =>
                        setForm({ ...form, prixVenteTnd: e.target.value })
                      }
                    />
                  </div>
                </div>

                {canViewCosts && (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: "12px",
                    }}
                  >
                    <div className="form-group">
                      <label className="form-label">Coût matière est. (TND)</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        className="form-input"
                        value={form.coutMatiereTnd}
                        onChange={(e) =>
                          setForm({ ...form, coutMatiereTnd: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Coût MO fixe (TND)</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        className="form-input"
                        value={form.coutMoTnd}
                        onChange={(e) =>
                          setForm({ ...form, coutMoTnd: e.target.value })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Accessoires / Emballage (TND)</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        className="form-input"
                        value={form.fraisAccessoiresTnd}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            fraisAccessoiresTnd: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Nomenclature des tailles</label>
                    <select
                      className="form-select"
                      value={form.typeGrilleTailles}
                      onChange={(e) => {
                        const nextType = e.target.value as "LETTRES" | "CHIFFRES";
                        setForm({
                          ...form,
                          typeGrilleTailles: nextType,
                          taillesSelectionnees:
                            nextType === "LETTRES"
                              ? ["S", "M", "L"]
                              : ["38", "40", "42"],
                        });
                      }}
                    >
                      <option value="LETTRES">Lettres (XS, S, M, L, XL, XXL)</option>
                      <option value="CHIFFRES">Chiffres (36, 38, 40, 42, 44, 46)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Couleur initiale</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.couleurInitiale}
                      onChange={(e) =>
                        setForm({ ...form, couleurInitiale: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Variantes initiales à générer (Tailles)
                  </label>
                  <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                    {grilleOptions.map((t) => {
                      const active = form.taillesSelectionnees.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTaille(t)}
                          className={`btn btn-sm ${
                            active ? "btn-primary" : "btn-secondary"
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Stock initial par variante (pièces)
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-input"
                    style={{ maxWidth: "160px" }}
                    value={form.stockInitialParTaille}
                    onChange={(e) =>
                      setForm({ ...form, stockInitialParTaille: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? "Enregistrement..." : "Créer le modèle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
