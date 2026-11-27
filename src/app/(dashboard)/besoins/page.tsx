"use client";

import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getBesoins, updateBesoinStatut, createBesoinManuel } from "@/actions/besoins";
import { getArticles } from "@/actions/stock";
import { getStatutBadge, getUniteLabel } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const STATUTS = ["TOUS", "EN_ATTENTE", "COMMANDE", "RECU", "COUVERT"];

export default function BesoinsPage() {
  const [besoins, setBesoins] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getBesoins({ statut: statutFilter, page });
    setBesoins(r.besoins);
    setTotal(r.total);
    setLoading(false);
  }, [statutFilter, page]);

  useEffect(() => { load(); }, [load]);

  const handleStatutChange = async (id: string, statut: string) => {
    await updateBesoinStatut(id, statut);
    load();
  };

  // KPIs
  const enAttente = besoins.filter(b => b.statut === "EN_ATTENTE").length;
  const commande = besoins.filter(b => b.statut === "COMMANDE").length;

  return (
    <>
      <Topbar title="Besoins" subtitle={`${total} besoin${total > 1 ? "s" : ""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Besoins en fournitures</h1>
            <p className="page-subtitle">Calcul des besoins nets et suivi des approvisionnements</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Icon path="M12 5v14M5 12h14" /> Besoin manuel
          </button>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon orange"><Icon path="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" size={20} /></div>
            <div><div className="kpi-label">En attente</div><div className="kpi-value">{enAttente}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon blue"><Icon path="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z M3 6h18 M16 10a4 4 0 0 1-8 0" size={20} /></div>
            <div><div className="kpi-label">Commandés</div><div className="kpi-value">{commande}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Icon path="M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4L12 14.01l-3-3" size={20} /></div>
            <div><div className="kpi-label">Total besoins</div><div className="kpi-value">{total}</div></div>
          </div>
        </div>

        <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
          <select className="form-select" style={{ maxWidth: 200 }} value={statutFilter} onChange={(e) => { setStatutFilter(e.target.value); setPage(1); }}>
            {STATUTS.map(s => <option key={s} value={s}>{s === "TOUS" ? "Tous les statuts" : getStatutBadge(s).label}</option>)}
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>OF</th>
                <th>Article</th>
                <th>Besoin brut</th>
                <th>Stock dispo</th>
                <th>Besoin net</th>
                <th>Statut</th>
                <th style={{ width: 140 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Chargement…</td></tr>
              ) : besoins.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="empty-state">
                    <div className="empty-state-icon"><Icon path="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" size={24} /></div>
                    <div className="empty-state-title">Aucun besoin</div>
                    <div className="empty-state-desc">Les besoins sont générés automatiquement lors de la création des OF.</div>
                  </div>
                </td></tr>
              ) : besoins.map((b: any) => {
                const s = getStatutBadge(b.statut);
                return (
                  <tr key={b.id}>
                    <td style={{ fontSize: 12, fontFamily: "monospace" }}>{b.of?.numero || (b.manuel ? "Manuel" : "—")}</td>
                    <td>
                      <span style={{ fontWeight: 500 }}>{b.article.nom}</span>
                      <span style={{ fontSize: 11, color: "var(--muted-foreground)", marginLeft: 6 }}>{b.article.reference}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{b.besoinBrut} {getUniteLabel(b.article.unite)}</td>
                    <td style={{ color: "var(--muted-foreground)" }}>{b.stockDisponible}</td>
                    <td style={{ fontWeight: 600, color: b.besoinNet > 0 ? "#DC2626" : "#16A34A" }}>{b.besoinNet}</td>
                    <td><Badge label={s.label} color={s.color} /></td>
                    <td>
                      <select className="form-select" style={{ fontSize: 12, padding: "4px 8px" }} value={b.statut} onChange={(e) => handleStatutChange(b.id, e.target.value)}>
                        {STATUTS.filter(st => st !== "TOUS").map(st => <option key={st} value={st}>{getStatutBadge(st).label}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showModal && <BesoinManuelModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
      </main>
    </>
  );
}

function BesoinManuelModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [articles, setArticles] = useState<any[]>([]);
  const [form, setForm] = useState({ articleId: "", besoinBrut: 0, notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getArticles({ pageSize: 200 }).then(r => setArticles(r.articles));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createBesoinManuel(form);
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <div className="modal-title">Besoin manuel</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Article *</label>
              <select className="form-select" required value={form.articleId} onChange={(e) => setForm({ ...form, articleId: e.target.value })}>
                <option value="">Choisir…</option>
                {articles.map((a: any) => <option key={a.id} value={a.id}>{a.reference} — {a.nom}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Quantité nécessaire *</label>
              <input className="form-input" type="number" step="0.01" min={0} required value={form.besoinBrut || ""} onChange={(e) => setForm({ ...form, besoinBrut: Number(e.target.value) })} />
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
