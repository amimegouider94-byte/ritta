"use client";

import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getOrdresFabrication, createOF, updateEtapeStatut, updateOFStatut } from "@/actions/production";
import { getVariantesProduitsFinis, cloturerOFEtCrediterStock } from "@/actions/commerce/production-passerelle";
import { getStatutBadge, formatDate } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const ETAPE_LABELS: Record<string, string> = {
  COUPE: "Coupe", MONTAGE: "Montage", FINITION: "Finition",
  REPASSAGE: "Repassage", CONTROLE_QUALITE: "Contrôle", EMBALLAGE: "Emballage",
};

export default function ProductionPage() {
  const [ofs, setOfs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [expandedOF, setExpandedOF] = useState<string | null>(null);
  const [clotureOF, setClotureOF] = useState<any>(null);
  const [variantes, setVariantes] = useState<any[]>([]);
  const [clotureVarianteId, setClotureVarianteId] = useState("");
  const [clotureQte, setClotureQte] = useState(1);
  const [clotureError, setClotureError] = useState("");
  const [clotureSaving, setClotureSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getOrdresFabrication({ search, statut: statutFilter, page });
    setOfs(r.ofs);
    setTotal(r.total);
    setLoading(false);
  }, [search, statutFilter, page]);

  useEffect(() => { load(); }, [load]);

  const handleEtapeUpdate = async (etapeId: string, statut: string) => {
    await updateEtapeStatut(etapeId, statut);
    load();
  };

  const openClotureModal = async (of: any) => {
    setClotureOF(of);
    setClotureVarianteId(of.varianteProduitId || "");
    setClotureQte(of.quantite || 1);
    setClotureError("");
    const res = await getVariantesProduitsFinis();
    if (res.success) setVariantes(res.data);
  };

  const handleClotureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clotureOF) return;
    setClotureSaving(true);
    setClotureError("");
    const res = await cloturerOFEtCrediterStock({
      ofId: clotureOF.id,
      varianteId: clotureVarianteId,
      quantiteProduite: Number(clotureQte),
    });
    setClotureSaving(false);
    if (!res.success) {
      setClotureError(res.error);
      return;
    }
    setClotureOF(null);
    load();
  };

  return (
    <>
      <Topbar title="Production" subtitle={`${total} OF`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Ordres de fabrication</h1>
            <p className="page-subtitle">Suivi de la production et des étapes de fabrication</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Icon path="M12 5v14M5 12h14" /> Nouvel OF
          </button>
        </div>

        <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
          <input className="form-input" placeholder="Rechercher…" style={{ maxWidth: 280 }} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select className="form-select" style={{ maxWidth: 170 }} value={statutFilter} onChange={(e) => { setStatutFilter(e.target.value); setPage(1); }}>
            <option value="TOUS">Tous statuts</option>
            <option value="EN_ATTENTE">En attente</option>
            <option value="COUPE">Coupe</option>
            <option value="MONTAGE">Montage</option>
            <option value="FINITION">Finition</option>
            <option value="TERMINE">Terminé</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 60, color: "var(--muted-foreground)" }}>Chargement…</div>
        ) : ofs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Icon path="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" size={24} /></div>
            <div className="empty-state-title">Aucun ordre de fabrication</div>
            <div className="empty-state-desc">Créez un OF depuis une commande confirmée.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {ofs.map((of: any) => {
              const statut = getStatutBadge(of.statut);
              const completedSteps = of.etapes.filter((e: any) => e.statut === "TERMINE").length;
              const totalSteps = of.etapes.length;
              const progress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;
              const isExpanded = expandedOF === of.id;

              return (
                <div key={of.id} className="card" style={{ padding: 0 }}>
                  <div
                    style={{ padding: "16px 20px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}
                    onClick={() => setExpandedOF(isExpanded ? null : of.id)}
                  >
                    <div className="flex items-center gap-4">
                      <div>
                        <span style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 13 }}>{of.numero}</span>
                        <span style={{ margin: "0 8px", color: "var(--muted-foreground)" }}>—</span>
                        <span style={{ fontWeight: 500 }}>{of.modeleNom}</span>
                        {of.taille && <span style={{ color: "var(--muted-foreground)", fontSize: 12, marginLeft: 8 }}>({of.taille})</span>}
                      </div>
                      <Badge label={`×${of.quantite}`} color="gray" />
                      <Badge label={statut.label} color={statut.color} />
                    </div>
                    <div className="flex items-center gap-3">
                      <div style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                        {of.commande?.client?.nom ? `${of.commande.client.nom} — ${of.commande.numero}` : "Collection Atelier"}
                      </div>
                      {progress === 100 && !of.varianteProduitId && (
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ background: "#15803D" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            openClotureModal(of);
                          }}
                        >
                          Clôturer & Créditer Stock
                        </button>
                      )}
                      {of.varianteProduitId && (
                        <Badge label="Crédité en stock" color="green" />
                      )}
                      <div style={{ width: 100, height: 6, background: "#F3F4F6", borderRadius: 3, overflow: "hidden" }}>
                        <div style={{ width: `${progress}%`, height: "100%", background: progress === 100 ? "#16A34A" : "#7C1D3F", borderRadius: 3, transition: "width 0.3s" }} />
                      </div>
                      <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{completedSteps}/{totalSteps}</span>
                      <span style={{ transform: isExpanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                        <Icon path="M6 9l6 6 6-6" />
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div style={{ borderTop: "1px solid var(--border)", padding: "16px 20px" }}>
                      <div style={{ fontSize: 12, color: "var(--muted-foreground)", marginBottom: 12 }}>
                        Début prévu: {formatDate(of.dateDebutPrev)} — Fin prévue: {formatDate(of.dateFinPrev)}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
                        {of.etapes.map((etape: any) => {
                          const es = getStatutBadge(etape.statut);
                          return (
                            <div key={etape.id} style={{
                              border: "1px solid var(--border)",
                              borderRadius: 8,
                              padding: "12px 14px",
                              background: etape.statut === "TERMINE" ? "#F0FDF4" : etape.statut === "EN_COURS" ? "#EFF6FF" : "white",
                            }}>
                              <div className="flex items-center justify-between" style={{ marginBottom: 6 }}>
                                <span style={{ fontWeight: 600, fontSize: 13 }}>{ETAPE_LABELS[etape.type] || etape.type}</span>
                                <Badge label={es.label} color={es.color} />
                              </div>
                              {etape.employe && <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{etape.employe.nom} {etape.employe.prenom}</div>}
                              <div className="flex gap-2" style={{ marginTop: 8 }}>
                                {etape.statut === "EN_ATTENTE" && (
                                  <button className="btn btn-primary btn-sm" onClick={() => handleEtapeUpdate(etape.id, "EN_COURS")}>Démarrer</button>
                                )}
                                {etape.statut === "EN_COURS" && (
                                  <button className="btn btn-primary btn-sm" style={{ background: "#16A34A" }} onClick={() => handleEtapeUpdate(etape.id, "TERMINE")}>Terminer</button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {showModal && <OFModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}

        {clotureOF && (
          <div className="modal-backdrop" onClick={() => setClotureOF(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title">Clôturer {clotureOF.numero} & Créditer le Stock</div>
                <button className="btn btn-ghost btn-sm" onClick={() => setClotureOF(null)}>✕</button>
              </div>
              <form onSubmit={handleClotureSubmit}>
                <div className="modal-body">
                  {clotureError && (
                    <div style={{ padding: 10, background: "#FEF2F2", color: "#B91C1C", borderRadius: 6, marginBottom: 12, fontSize: 13 }}>
                      {clotureError}
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Variante produit fini à créditer *</label>
                    <select
                      className="form-select"
                      required
                      value={clotureVarianteId}
                      onChange={(e) => setClotureVarianteId(e.target.value)}
                    >
                      <option value="">Sélectionner une variante…</option>
                      {variantes.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.produitFini.nom} — {v.couleur} / {v.taille} ({v.sku}) [Stock: {v.stockDisponible}]
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quantité produite conforme *</label>
                    <input
                      type="number"
                      min={1}
                      className="form-input"
                      required
                      value={clotureQte}
                      onChange={(e) => setClotureQte(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setClotureOF(null)}>Annuler</button>
                  <button type="submit" className="btn btn-primary" disabled={clotureSaving}>
                    {clotureSaving ? "Validation…" : "Créditer le stock"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function OFModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [variantes, setVariantes] = useState<any[]>([]);
  const [form, setForm] = useState({ varianteProduitId: "", modeleNom: "", quantite: 1, taille: "", dateDebutPrev: "", dateFinPrev: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getVariantesProduitsFinis().then((r) => {
      if (r.success) setVariantes(r.data);
    });
  }, []);

  const handleSelectVariante = (varId: string) => {
    const v = variantes.find((x) => x.id === varId);
    setForm((prev) => ({
      ...prev,
      varianteProduitId: varId,
      modeleNom: v ? `${v.produitFini.nom} (${v.couleur})` : prev.modeleNom,
      taille: v ? v.taille : prev.taille,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createOF({
      varianteProduitId: form.varianteProduitId || null,
      modeleNom: form.modeleNom,
      quantite: Number(form.quantite),
      taille: form.taille,
      dateDebutPrev: form.dateDebutPrev,
      dateFinPrev: form.dateFinPrev,
      notes: form.notes,
    });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Nouvel ordre de fabrication (Collection / Stock)</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Variante catalogue cible (optionnel)</label>
              <select className="form-select" value={form.varianteProduitId} onChange={(e) => handleSelectVariante(e.target.value)}>
                <option value="">— Saisie libre / Nouveau modèle —</option>
                {variantes.map((v: any) => (
                  <option key={v.id} value={v.id}>
                    {v.produitFini.nom} — {v.couleur} / {v.taille} ({v.sku}) [Stock: {v.stockDisponible}]
                  </option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Modèle / Article *</label>
                <input className="form-input" required value={form.modeleNom} onChange={(e) => setForm({ ...form, modeleNom: e.target.value })} placeholder="Ex: Robe soirée" />
              </div>
              <div className="form-group">
                <label className="form-label">Quantité *</label>
                <input className="form-input" type="number" min={1} required value={form.quantite} onChange={(e) => setForm({ ...form, quantite: Number(e.target.value) })} />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Taille</label>
                <input className="form-input" value={form.taille} onChange={(e) => setForm({ ...form, taille: e.target.value })} placeholder="M, L, 42…" />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <input className="form-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Début prévu</label>
                <input className="form-input" type="date" value={form.dateDebutPrev} onChange={(e) => setForm({ ...form, dateDebutPrev: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Fin prévue</label>
                <input className="form-input" type="date" value={form.dateFinPrev} onChange={(e) => setForm({ ...form, dateFinPrev: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Création…" : "Créer l'OF"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
