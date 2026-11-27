"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getFournisseurs, createFournisseur, deleteFournisseur, getBonsCommande, createBonCommande, updateStatutBC } from "@/actions/achats";
import { getArticles } from "@/actions/stock";
import { getStatutBadge, formatMillimes, formatDateShort } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const STATUTS_BC = ["TOUS", "BROUILLON", "ENVOYE", "PARTIELLEMENT_RECU", "RECU", "ANNULE"];

export default function AchatsPage() {
  const [tab, setTab] = useState<"fournisseurs" | "bons">("fournisseurs");
  const [fournisseurs, setFournisseurs] = useState<any[]>([]);
  const [totalF, setTotalF] = useState(0);
  const [bons, setBons] = useState<any[]>([]);
  const [totalB, setTotalB] = useState(0);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showFournModal, setShowFournModal] = useState(false);
  const [showBCModal, setShowBCModal] = useState(false);

  const loadFournisseurs = useCallback(async () => {
    setLoading(true);
    const r = await getFournisseurs({ search, page });
    setFournisseurs(r.fournisseurs);
    setTotalF(r.total);
    setLoading(false);
  }, [search, page]);

  const loadBons = useCallback(async () => {
    setLoading(true);
    const r = await getBonsCommande({ search, statut: statutFilter, page });
    setBons(r.bons);
    setTotalB(r.total);
    setLoading(false);
  }, [search, statutFilter, page]);

  useEffect(() => {
    if (tab === "fournisseurs") loadFournisseurs();
    else loadBons();
  }, [tab, loadFournisseurs, loadBons]);

  return (
    <>
      <Topbar title="Achats" subtitle={tab === "fournisseurs" ? `${totalF} fournisseur${totalF > 1 ? "s" : ""}` : `${totalB} bon${totalB > 1 ? "s" : ""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestion des achats</h1>
            <p className="page-subtitle">Fournisseurs, bons de commande et réceptions</p>
          </div>
          <div className="flex gap-2">
            {tab === "fournisseurs" && (
              <button className="btn btn-primary" onClick={() => setShowFournModal(true)}>
                <Icon path="M12 5v14M5 12h14" /> Nouveau fournisseur
              </button>
            )}
            {tab === "bons" && (
              <button className="btn btn-primary" onClick={() => setShowBCModal(true)}>
                <Icon path="M12 5v14M5 12h14" /> Nouveau bon
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-2" style={{ marginBottom: 20 }}>
          <button className={`btn ${tab === "fournisseurs" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => { setTab("fournisseurs"); setPage(1); }}>Fournisseurs</button>
          <button className={`btn ${tab === "bons" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => { setTab("bons"); setPage(1); }}>Bons de commande</button>
        </div>

        {tab === "fournisseurs" && (
          <>
            <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
              <input className="form-input" placeholder="Rechercher…" style={{ maxWidth: 280 }} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Contact</th>
                    <th>Téléphone</th>
                    <th>Articles</th>
                    <th>Bons CMD</th>
                    <th style={{ width: 80 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Chargement…</td></tr>
                  ) : fournisseurs.length === 0 ? (
                    <tr><td colSpan={6}>
                      <div className="empty-state">
                        <div className="empty-state-icon"><Icon path="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z M3 6h18" size={24} /></div>
                        <div className="empty-state-title">Aucun fournisseur</div>
                        <div className="empty-state-desc">Ajoutez vos fournisseurs de matières premières.</div>
                      </div>
                    </td></tr>
                  ) : fournisseurs.map((f: any) => (
                    <tr key={f.id}>
                      <td style={{ fontWeight: 600 }}>{f.nom}</td>
                      <td style={{ color: "var(--muted-foreground)", fontSize: 13 }}>{f.contact || "—"}</td>
                      <td style={{ fontSize: 13 }}>{f.telephone || "—"}</td>
                      <td><Badge label={`${f._count.articles}`} color="gray" /></td>
                      <td><Badge label={`${f._count.bonsCommande}`} color="blue" /></td>
                      <td>
                        <button className="btn btn-ghost btn-sm" style={{ color: "#DC2626" }} onClick={async () => { await deleteFournisseur(f.id); loadFournisseurs(); }} title="Supprimer">
                          <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === "bons" && (
          <>
            <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
              <input className="form-input" placeholder="Rechercher…" style={{ maxWidth: 280 }} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              <select className="form-select" style={{ maxWidth: 200 }} value={statutFilter} onChange={(e) => { setStatutFilter(e.target.value); setPage(1); }}>
                {STATUTS_BC.map(s => <option key={s} value={s}>{s === "TOUS" ? "Tous les statuts" : getStatutBadge(s).label}</option>)}
              </select>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Fournisseur</th>
                    <th>Date</th>
                    <th>Total HT</th>
                    <th>Lignes</th>
                    <th>Statut</th>
                    <th style={{ width: 140 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Chargement…</td></tr>
                  ) : bons.length === 0 ? (
                    <tr><td colSpan={7}>
                      <div className="empty-state">
                        <div className="empty-state-icon"><Icon path="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" size={24} /></div>
                        <div className="empty-state-title">Aucun bon de commande</div>
                        <div className="empty-state-desc">Créez un bon de commande fournisseur.</div>
                      </div>
                    </td></tr>
                  ) : bons.map((b: any) => {
                    const s = getStatutBadge(b.statut);
                    return (
                      <tr key={b.id}>
                        <td>
                          <Link
                            href={`/achats/bc/${b.id}`}
                            style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12, color: "var(--brand-primary)", textDecoration: "underline" }}
                          >
                            {b.numero}
                          </Link>
                        </td>
                        <td style={{ fontWeight: 500 }}>{b.fournisseur.nom}</td>
                        <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{formatDateShort(b.dateCommande)}</td>
                        <td style={{ fontWeight: 600 }}>{formatMillimes(b.totalHtMillimes)}</td>
                        <td><Badge label={`${b._count.lignes}`} color="gray" /></td>
                        <td><Badge label={s.label} color={s.color} /></td>
                        <td>
                          <div className="flex gap-1 items-center">
                            <a
                              href={`/api/pdf/bon-commande/${b.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                              title="Télécharger PDF"
                              style={{ padding: "4px 8px" }}
                            >
                              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
                            </a>
                            <select className="form-select" style={{ fontSize: 11, padding: "3px 6px" }} value={b.statut} onChange={(e) => { updateStatutBC(b.id, e.target.value); loadBons(); }}>
                              {STATUTS_BC.filter(st => st !== "TOUS").map(st => <option key={st} value={st}>{getStatutBadge(st).label}</option>)}
                            </select>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {showFournModal && <FournisseurModal onClose={() => setShowFournModal(false)} onSaved={() => { setShowFournModal(false); loadFournisseurs(); }} />}
        {showBCModal && <BCModal fournisseurs={fournisseurs} onClose={() => setShowBCModal(false)} onSaved={() => { setShowBCModal(false); loadBons(); }} />}
      </main>
    </>
  );
}

function FournisseurModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ nom: "", contact: "", telephone: "", email: "", adresse: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createFournisseur(form);
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Nouveau fournisseur</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Nom *</label>
              <input className="form-input" required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Société Textiles SA" />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Contact</label>
                <input className="form-input" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Téléphone</label>
                <input className="form-input" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Adresse</label>
                <input className="form-input" value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea className="form-textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Création…" : "Créer"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BCModal({ fournisseurs, onClose, onSaved }: { fournisseurs: any[]; onClose: () => void; onSaved: () => void }) {
  const [articles, setArticles] = useState<any[]>([]);
  const [form, setForm] = useState({ fournisseurId: "", dateLivrPrev: "", notes: "" });
  const [lignes, setLignes] = useState<{ articleId: string; quantite: number; prixUnitMillimes: number }[]>([{ articleId: "", quantite: 0, prixUnitMillimes: 0 }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getArticles({ pageSize: 200 }).then(r => setArticles(r.articles));
  }, []);

  const addLigne = () => setLignes([...lignes, { articleId: "", quantite: 0, prixUnitMillimes: 0 }]);
  const removeLigne = (i: number) => setLignes(lignes.filter((_, idx) => idx !== i));
  const updateLigne = (i: number, field: string, value: any) => {
    const updated = [...lignes];
    (updated[i] as any)[field] = value;
    setLignes(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createBonCommande({ ...form, lignes: lignes.filter(l => l.articleId) });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div className="modal-title">Nouveau bon de commande</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Fournisseur *</label>
                <select className="form-select" required value={form.fournisseurId} onChange={(e) => setForm({ ...form, fournisseurId: e.target.value })}>
                  <option value="">Choisir…</option>
                  {fournisseurs.map((f: any) => <option key={f.id} value={f.id}>{f.nom}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Date livraison prévue</label>
                <input className="form-input" type="date" value={form.dateLivrPrev} onChange={(e) => setForm({ ...form, dateLivrPrev: e.target.value })} />
              </div>
            </div>

            <div style={{ marginTop: 12, marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Lignes</div>
            {lignes.map((l, i) => (
              <div key={i} className="flex items-center gap-2" style={{ marginBottom: 8 }}>
                <select className="form-select" style={{ flex: 2 }} value={l.articleId} onChange={(e) => updateLigne(i, "articleId", e.target.value)}>
                  <option value="">Article…</option>
                  {articles.map((a: any) => <option key={a.id} value={a.id}>{a.reference} — {a.nom}</option>)}
                </select>
                <input className="form-input" style={{ flex: 1 }} type="number" step="0.01" placeholder="Qté" value={l.quantite || ""} onChange={(e) => updateLigne(i, "quantite", Number(e.target.value))} />
                <input className="form-input" style={{ flex: 1 }} type="number" placeholder="Prix (mill.)" value={l.prixUnitMillimes || ""} onChange={(e) => updateLigne(i, "prixUnitMillimes", Number(e.target.value))} />
                {lignes.length > 1 && <button type="button" className="btn btn-ghost btn-sm" style={{ color: "#DC2626" }} onClick={() => removeLigne(i)}>✕</button>}
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addLigne}>+ Ligne</button>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Création…" : "Créer"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
