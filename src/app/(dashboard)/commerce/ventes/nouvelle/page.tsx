"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { CanalVente } from "@prisma/client";
import { getVariantesProduitsFinis } from "@/actions/commerce/production-passerelle";
import { createVente } from "@/actions/commerce/ventes";

function formatTnd(millimes: number): string {
  return `${(millimes / 1000).toFixed(3)} TND`;
}

const CANAUX: Array<{ value: CanalVente; label: string }> = [
  { value: CanalVente.INSTAGRAM, label: "Instagram DM" },
  { value: CanalVente.FACEBOOK, label: "Facebook" },
  { value: CanalVente.WHATSAPP, label: "WhatsApp" },
  { value: CanalVente.BOUTIQUE_ATELIER, label: "Boutique / Atelier" },
  { value: CanalVente.SITE_WEB, label: "Site Web" },
  { value: CanalVente.DEPOT_VENTE, label: "Dépôt-vente" },
];

const TRANSPORTEURS = [
  "Aramex",
  "Yalidine",
  "First Delivery",
  "Coursier privé",
  "Livraison propre",
];

interface PanierLigne {
  varianteId: string;
  sku: string;
  nom: string;
  taille: string;
  couleur: string;
  stockDisponible: number;
  quantite: number;
  prixUnitaireVente: number;
  remiseLignePct: number;
}

export default function NouvelleVentePage() {
  const router = useRouter();
  const [variantes, setVariantes] = useState<any[]>([]);
  const [searchVar, setSearchVar] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [canal, setCanal] = useState<CanalVente>(CanalVente.INSTAGRAM);
  const [nomContactDirect, setNomContactDirect] = useState("");
  const [handleSocial, setHandleSocial] = useState("");
  const [telephoneContact, setTelephoneContact] = useState("");
  const [adresseLivraison, setAdresseLivraison] = useState("");
  const [villeLivraison, setVilleLivraison] = useState("");
  const [estLivraison, setEstLivraison] = useState(true);
  const [estCod, setEstCod] = useState(true);
  const [transporteur, setTransporteur] = useState("Aramex");
  const [fraisLivraisonTnd, setFraisLivraisonTnd] = useState("8.000");
  const [coutLivraisonReelTnd, setCoutLivraisonReelTnd] = useState("8.000");
  const [remiseGlobaleTnd, setRemiseGlobaleTnd] = useState("0");
  const [notes, setNotes] = useState("");
  const [panier, setPanier] = useState<PanierLigne[]>([]);

  useEffect(() => {
    getVariantesProduitsFinis().then((vRes) => {
      if (vRes.success) setVariantes(vRes.data);
      setLoading(false);
    });
  }, []);

  function handleCanalChange(next: CanalVente) {
    setCanal(next);
    if (next === CanalVente.BOUTIQUE_ATELIER) {
      setEstLivraison(false);
      setEstCod(false);
      setFraisLivraisonTnd("0");
      setCoutLivraisonReelTnd("0");
    } else {
      setEstLivraison(true);
      setEstCod(true);
      if (fraisLivraisonTnd === "0") setFraisLivraisonTnd("8.000");
      if (coutLivraisonReelTnd === "0") setCoutLivraisonReelTnd("8.000");
    }
  }

  function addVariante(v: any) {
    if (v.stockDisponible <= 0) {
      setError(`Stock épuisé pour ${v.sku}`);
      return;
    }
    setError("");
    setPanier((prev) => {
      const idx = prev.findIndex((p) => p.varianteId === v.id);
      if (idx >= 0) {
        const copy = [...prev];
        if (copy[idx].quantite + 1 > v.stockDisponible) {
          setError(`Stock max atteint pour ${v.sku} (${v.stockDisponible})`);
          return prev;
        }
        copy[idx] = { ...copy[idx], quantite: copy[idx].quantite + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          varianteId: v.id,
          sku: v.sku,
          nom: v.produitFini.nom,
          taille: v.taille,
          couleur: v.couleur,
          stockDisponible: v.stockDisponible,
          quantite: 1,
          prixUnitaireVente: v.produitFini.prixVenteTtc,
          remiseLignePct: 0,
        },
      ];
    });
  }

  function updateQte(varianteId: string, qte: number) {
    setPanier((prev) =>
      prev
        .map((p) =>
          p.varianteId === varianteId
            ? { ...p, quantite: Math.min(Math.max(1, qte), p.stockDisponible) }
            : p
        )
    );
  }

  function removeLine(varianteId: string) {
    setPanier((prev) => prev.filter((p) => p.varianteId !== varianteId));
  }

  const totalArticles = panier.reduce(
    (s, l) => s + Math.round(l.quantite * l.prixUnitaireVente * (1 - l.remiseLignePct / 100)),
    0
  );
  const remiseMillimes = Math.round((parseFloat(remiseGlobaleTnd) || 0) * 1000);
  const fraisLivClient = estLivraison
    ? Math.round((parseFloat(fraisLivraisonTnd) || 0) * 1000)
    : 0;
  const coutLivReel = estLivraison
    ? Math.round((parseFloat(coutLivraisonReelTnd) || 0) * 1000)
    : 0;
  const totalClient = Math.max(0, totalArticles - remiseMillimes) + fraisLivClient;

  const filteredVariantes = variantes.filter((v) => {
    if (!searchVar.trim()) return true;
    const q = searchVar.toLowerCase();
    return (
      v.sku.toLowerCase().includes(q) ||
      v.produitFini.nom.toLowerCase().includes(q) ||
      v.couleur.toLowerCase().includes(q) ||
      v.taille.toLowerCase().includes(q)
    );
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (panier.length === 0) {
      setError("Ajoutez au moins un article au panier.");
      return;
    }
    setSaving(true);
    setError("");

    const res = await createVente({
      canal,
      clientId: null,
      nomContactDirect: nomContactDirect.trim() || null,
      handleSocial: handleSocial.trim() || null,
      telephoneContact: telephoneContact.trim() || null,
      adresseLivraison: adresseLivraison.trim() || null,
      villeLivraison: villeLivraison.trim() || null,
      transporteur: estLivraison ? transporteur : null,
      remiseMillimes,
      fraisLivraisonClient: fraisLivClient,
      coutLivraisonReel: coutLivReel,
      commissionPlateforme: 0,
      estLivraison,
      estCod: estLivraison && estCod,
      notes: notes.trim() || null,
      lignes: panier.map((l) => ({
        varianteId: l.varianteId,
        quantite: l.quantite,
        prixUnitaireVente: l.prixUnitaireVente,
        remiseLignePct: l.remiseLignePct,
      })),
    });

    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }

    router.push(`/commerce/ventes/${res.data.id}`);
  }

  return (
    <>
      <Topbar
        title="Nouvelle Vente Multicanale"
        subtitle="Saisie express réseaux sociaux ou comptoir boutique"
      />
      <div className="page-content">
        <div style={{ marginBottom: "16px" }}>
          <Link href="/commerce/ventes" className="btn btn-secondary btn-sm">
            ← Retour aux ventes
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

        <form onSubmit={handleSubmit}>
          <div className="grid-2" style={{ alignItems: "start", gap: "20px" }}>
            {/* Colonne gauche : Canal + Cliente + Livraison */}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="card">
                <div className="section-header">
                  <h3 className="section-title">1. Canal de vente</h3>
                </div>
                <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
                  {CANAUX.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => handleCanalChange(c.value)}
                      className={`btn btn-sm ${
                        canal === c.value ? "btn-primary" : "btn-secondary"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="card">
                <div className="section-header">
                  <h3 className="section-title">2. Acheteur en ligne</h3>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Nom complet *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Sarah Ben Salem"
                      value={nomContactDirect}
                      onChange={(e) => setNomContactDirect(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">@Instagram / Pseudo / FB</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="@sarah_couture"
                      value={handleSocial}
                      onChange={(e) => setHandleSocial(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Téléphone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="20 123 456"
                    value={telephoneContact}
                    onChange={(e) => setTelephoneContact(e.target.value)}
                  />
                </div>
              </div>

              <div className="card">
                <div className="section-header">
                  <h3 className="section-title">3. Expédition & Paiement COD</h3>
                </div>
                <div className="flex items-center gap-4" style={{ marginBottom: "12px" }}>
                  <label className="flex items-center gap-2" style={{ cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={estLivraison}
                      onChange={(e) => setEstLivraison(e.target.checked)}
                    />
                    <span>Colis à expédier</span>
                  </label>
                  {estLivraison && (
                    <label className="flex items-center gap-2" style={{ cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={estCod}
                        onChange={(e) => setEstCod(e.target.checked)}
                      />
                      <span>Paiement à la livraison (COD)</span>
                    </label>
                  )}
                </div>

                {estLivraison && (
                  <>
                    <div className="grid-2">
                      <div className="form-group">
                        <label className="form-label">Transporteur</label>
                        <select
                          className="form-select"
                          value={transporteur}
                          onChange={(e) => setTransporteur(e.target.value)}
                        >
                          {TRANSPORTEURS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Ville / Gouvernorat</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="Tunis, Sousse, Sfax..."
                          value={villeLivraison}
                          onChange={(e) => setVilleLivraison(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Adresse de livraison</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Rue, résidence, repère..."
                        value={adresseLivraison}
                        onChange={(e) => setAdresseLivraison(e.target.value)}
                      />
                    </div>
                    <div className="grid-2">
                      <div className="form-group">
                        <label className="form-label">Frais facturés cliente (TND)</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="form-input"
                          value={fraisLivraisonTnd}
                          onChange={(e) => setFraisLivraisonTnd(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Coût réel transporteur (TND)</label>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          className="form-input"
                          value={coutLivraisonReelTnd}
                          onChange={(e) => setCoutLivraisonReelTnd(e.target.value)}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Colonne droite : Sélection articles + Panier */}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="card">
                <div className="section-header">
                  <h3 className="section-title">4. Ajouter des articles</h3>
                </div>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Rechercher modèle, SKU, taille, couleur..."
                  value={searchVar}
                  onChange={(e) => setSearchVar(e.target.value)}
                  style={{ marginBottom: "12px" }}
                />
                <div
                  style={{
                    maxHeight: "240px",
                    overflowY: "auto",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                  }}
                >
                  {loading ? (
                    <div style={{ padding: "16px", color: "#78716C" }}>
                      Chargement du catalogue...
                    </div>
                  ) : filteredVariantes.length === 0 ? (
                    <div style={{ padding: "16px", color: "#78716C" }}>
                      Aucune variante trouvée.
                    </div>
                  ) : (
                    filteredVariantes.slice(0, 30).map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between"
                        style={{
                          padding: "8px 12px",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500, fontSize: "13px" }}>
                            {v.produitFini.nom} — {v.couleur} ({v.taille})
                          </div>
                          <div style={{ fontSize: "11px", color: "#78716C" }}>
                            {v.sku} • {formatTnd(v.produitFini.prixVenteTtc)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`badge ${
                              v.stockDisponible > 0 ? "badge-green" : "badge-red"
                            }`}
                          >
                            {v.stockDisponible} dispo
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={v.stockDisponible <= 0}
                            onClick={() => addVariante(v)}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card">
                <div className="section-header">
                  <h3 className="section-title">Panier ({panier.length})</h3>
                </div>
                {panier.length === 0 ? (
                  <p style={{ color: "#78716C", fontSize: "13px" }}>
                    Sélectionnez des variantes ci-dessus.
                  </p>
                ) : (
                  <div className="table-wrapper" style={{ marginBottom: "16px" }}>
                    <table>
                      <thead>
                        <tr>
                          <th>Article</th>
                          <th>Qté</th>
                          <th>PU</th>
                          <th>Total</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {panier.map((l) => (
                          <tr key={l.varianteId}>
                            <td>
                              <div style={{ fontWeight: 500, fontSize: "13px" }}>
                                {l.nom}
                              </div>
                              <div style={{ fontSize: "11px", color: "#78716C" }}>
                                {l.taille} • {l.couleur}
                              </div>
                            </td>
                            <td>
                              <input
                                type="number"
                                min={1}
                                max={l.stockDisponible}
                                className="form-input"
                                style={{ width: "64px", padding: "4px 8px" }}
                                value={l.quantite}
                                onChange={(e) =>
                                  updateQte(
                                    l.varianteId,
                                    parseInt(e.target.value || "1", 10)
                                  )
                                }
                              />
                            </td>
                            <td>{formatTnd(l.prixUnitaireVente)}</td>
                            <td style={{ fontWeight: 600 }}>
                              {formatTnd(l.quantite * l.prixUnitaireVente)}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: "#B91C1C" }}
                                onClick={() => removeLine(l.varianteId)}
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Remise globale (TND)</label>
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      className="form-input"
                      value={remiseGlobaleTnd}
                      onChange={(e) => setRemiseGlobaleTnd(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Notes internes</label>
                    <input
                      type="text"
                      className="form-input"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div
                  style={{
                    padding: "12px",
                    background: "#F9FAFB",
                    borderRadius: "8px",
                    marginBottom: "16px",
                  }}
                >
                  <div className="flex justify-between" style={{ marginBottom: "4px" }}>
                    <span>Sous-total articles :</span>
                    <span>{formatTnd(totalArticles)}</span>
                  </div>
                  {remiseMillimes > 0 && (
                    <div className="flex justify-between" style={{ marginBottom: "4px", color: "#B91C1C" }}>
                      <span>Remise :</span>
                      <span>-{formatTnd(remiseMillimes)}</span>
                    </div>
                  )}
                  {estLivraison && (
                    <div className="flex justify-between" style={{ marginBottom: "4px" }}>
                      <span>Frais de livraison :</span>
                      <span>{formatTnd(fraisLivClient)}</span>
                    </div>
                  )}
                  <div
                    className="flex justify-between"
                    style={{
                      fontWeight: 700,
                      fontSize: "16px",
                      paddingTop: "8px",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <span>Total à payer ({estCod && estLivraison ? "CRBT" : "Net"}) :</span>
                    <span>{formatTnd(totalClient)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  disabled={saving || panier.length === 0}
                >
                  {saving ? "Enregistrement & déstockage..." : "Valider la vente"}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}
