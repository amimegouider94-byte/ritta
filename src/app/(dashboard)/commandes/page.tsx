"use client";

import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getCommandes, createCommande, updateStatutCommande, deleteCommande } from "@/actions/commandes";
import { getClients } from "@/actions/clients";
import { formatMillimesShort, formatDate, getStatutBadge, getTypeCommandeLabel } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d={path} />
    </svg>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

export default function CommandesPage() {
  const [commandes, setCommandes] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [typeFilter, setTypeFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getCommandes({ search, statut: statutFilter, type: typeFilter, page });
    setCommandes(r.commandes);
    setTotal(r.total);
    setLoading(false);
  }, [search, statutFilter, typeFilter, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <Topbar title="Commandes" subtitle={`${total} commande${total > 1 ? "s" : ""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Commandes</h1>
            <p className="page-subtitle">Suivi de toutes les commandes clients</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Icon path="M12 5v14M5 12h14" /> Nouvelle commande
          </button>
        </div>

        <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
          <input className="form-input" placeholder="Rechercher…" style={{ maxWidth: 280 }} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select className="form-select" style={{ maxWidth: 170 }} value={statutFilter} onChange={(e) => { setStatutFilter(e.target.value); setPage(1); }}>
            <option value="TOUS">Tous statuts</option>
            <option value="BROUILLON">Brouillon</option>
            <option value="CONFIRMEE">Confirmée</option>
            <option value="EN_PRODUCTION">En production</option>
            <option value="PRETE">Prête</option>
            <option value="LIVREE">Livrée</option>
            <option value="ANNULEE">Annulée</option>
          </select>
          <select className="form-select" style={{ maxWidth: 150 }} value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
            <option value="TOUS">Tous types</option>
            <option value="SUR_MESURE">Sur mesure</option>
            <option value="RETOUCHE">Retouche</option>
            <option value="SERIE">Série</option>
            <option value="FACON">Façon</option>
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>N°</th>
                <th>Client</th>
                <th>Type</th>
                <th>Livraison</th>
                <th>Total TTC</th>
                <th>Statut</th>
                <th style={{ width: 120 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Chargement…</td></tr>
              ) : commandes.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state">
                    <div className="empty-state-icon"><Icon path="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" size={24} /></div>
                    <div className="empty-state-title">Aucune commande</div>
                    <div className="empty-state-desc">Créez votre première commande pour commencer.</div>
                  </div>
                </td></tr>
              ) : commandes.map((c: any) => {
                const statut = getStatutBadge(c.statut);
                return (
                  <tr key={c.id}>
                    <td>
                      <a href={`/commandes/${c.id}`} style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12, color: "var(--primary)", textDecoration: "none" }}>
                        {c.numero}
                      </a>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{c.client.nom} {c.client.prenom || ""}</div>
                    </td>
                    <td><Badge label={getTypeCommandeLabel(c.type)} color="gray" /></td>
                    <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{formatDate(c.dateLivraisonPrev)}</td>
                    <td style={{ fontWeight: 600, fontSize: 13 }}>{formatMillimesShort(c.totalTtcMillimes)}</td>
                    <td><Badge label={statut.label} color={statut.color} /></td>
                    <td>
                      <div className="flex gap-2">
                        {c.statut === "BROUILLON" && (
                          <button className="btn btn-ghost btn-sm" onClick={async () => { await updateStatutCommande(c.id, "CONFIRMEE"); load(); }} title="Confirmer">
                            <Icon path="M5 13l4 4L19 7" />
                          </button>
                        )}
                        {c.statut === "PRETE" && (
                          <button className="btn btn-ghost btn-sm" onClick={async () => { await updateStatutCommande(c.id, "LIVREE"); load(); }} title="Marquer livrée">
                            <Icon path="M20 6L9 17l-5-5" />
                          </button>
                        )}
                        {!["LIVREE", "ANNULEE"].includes(c.statut) && (
                          <button className="btn btn-ghost btn-sm" style={{ color: "#DC2626" }} onClick={async () => { await deleteCommande(c.id); load(); }} title="Supprimer">
                            <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {total > 20 && (
          <div className="flex items-center justify-between" style={{ marginTop: 16 }}>
            <span className="text-sm text-muted">Page {page} / {Math.ceil(total / 20)}</span>
            <div className="flex gap-2">
              <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Précédent</button>
              <button className="btn btn-secondary btn-sm" disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(page + 1)}>Suivant →</button>
            </div>
          </div>
        )}

        {showModal && <CommandeModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
      </main>
    </>
  );
}

function CommandeModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [clients, setClients] = useState<any[]>([]);
  const [form, setForm] = useState({ clientId: "", type: "SUR_MESURE", dateLivraisonPrev: "", notes: "" });
  const [lignes, setLignes] = useState([{ description: "", quantite: 1, prixUnitaireHt: 0 }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getClients({ pageSize: 100 }).then((r) => setClients(r.clients));
  }, []);

  const addLigne = () => setLignes([...lignes, { description: "", quantite: 1, prixUnitaireHt: 0 }]);
  const removeLigne = (i: number) => setLignes(lignes.filter((_, idx) => idx !== i));
  const updateLigne = (i: number, key: string, val: any) => {
    const next = [...lignes];
    (next[i] as any)[key] = val;
    setLignes(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createCommande({
      ...form,
      lignes: lignes.map((l) => ({
        description: l.description,
        quantite: l.quantite,
        prixUnitaireHtMillimes: Math.round(l.prixUnitaireHt * 1000), // TND → millimes
      })),
    });
    setSaving(false);
    onSaved();
  };

  const totalHt = lignes.reduce((sum, l) => sum + l.quantite * l.prixUnitaireHt, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
        <div className="modal-header">
          <div className="modal-title">Nouvelle commande</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Client *</label>
                <select className="form-select" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                  <option value="">Sélectionner…</option>
                  {clients.map((c: any) => <option key={c.id} value={c.id}>{c.nom} {c.prenom || ""}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Type</label>
                <select className="form-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="SUR_MESURE">Sur mesure</option>
                  <option value="RETOUCHE">Retouche</option>
                  <option value="SERIE">Série</option>
                  <option value="FACON">Façon</option>
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Date livraison prévue</label>
                <input className="form-input" type="date" value={form.dateLivraisonPrev} onChange={(e) => setForm({ ...form, dateLivraisonPrev: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <input className="form-input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>

            <div className="section-header" style={{ marginTop: 16 }}>
              <div className="section-title">Lignes de commande</div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addLigne}>+ Ligne</button>
            </div>
            {lignes.map((l, i) => (
              <div key={i} className="flex gap-3 items-center" style={{ marginBottom: 10 }}>
                <input className="form-input" placeholder="Description" style={{ flex: 2 }} value={l.description} onChange={(e) => updateLigne(i, "description", e.target.value)} required />
                <input className="form-input" type="number" placeholder="Qté" style={{ width: 70 }} min={1} value={l.quantite} onChange={(e) => updateLigne(i, "quantite", Number(e.target.value))} required />
                <input className="form-input" type="number" placeholder="Prix HT (TND)" style={{ width: 130 }} step="0.001" value={l.prixUnitaireHt || ""} onChange={(e) => updateLigne(i, "prixUnitaireHt", Number(e.target.value))} required />
                {lignes.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeLigne(i)} style={{ color: "#DC2626" }}>✕</button>
                )}
              </div>
            ))}
            <div style={{ textAlign: "right", fontWeight: 600, fontSize: 15, marginTop: 8 }}>
              Total HT: {totalHt.toFixed(3)} TND
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Création…" : "Créer la commande"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
