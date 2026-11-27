"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getArticles, createArticle, deleteArticle, createMouvement, getMouvements } from "@/actions/stock";
import { getCategorieLabel, getUniteLabel } from "@/lib/utils";
import { useSession } from "next-auth/react";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const CATEGORIES = ["TOUS", "TISSU", "DOUBLURE", "FIL", "BOUTON", "FERMETURE", "ETIQUETTE", "EMBALLAGE", "ELASTIQUE", "AUTRE"];
const UNITES = ["METRE", "PIECE", "BOBINE", "KG", "ROULEAU"];

export default function StockPage() {
  const { data: session } = useSession();
  const [articles, setArticles] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showMvtModal, setShowMvtModal] = useState<string | null>(null);
  const [tab, setTab] = useState<"articles" | "mouvements">("articles");
  const [mouvements, setMouvements] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getArticles({ search, categorie: catFilter, page });
    setArticles(r.articles);
    setTotal(r.total);
    setLoading(false);
  }, [search, catFilter, page]);

  useEffect(() => { load(); }, [load]);

  const loadMouvements = async () => {
    const r = await getMouvements(undefined, 1, 50);
    setMouvements(r.mouvements);
  };

  useEffect(() => { if (tab === "mouvements") loadMouvements(); }, [tab]);

  return (
    <>
      <Topbar title="Stock" subtitle={`${total} article${total > 1 ? "s" : ""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestion du stock</h1>
            <p className="page-subtitle">Articles, matières premières et mouvements</p>
          </div>
          <div className="flex gap-2">
            <a
              href="/api/export/excel?type=stock"
              className="btn btn-secondary"
              id="btn-export-excel-stock"
              title="Exporter l'inventaire valorisé en fichier Excel"
            >
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Exporter Excel
            </a>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Icon path="M12 5v14M5 12h14" /> Nouvel article
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2" style={{ marginBottom: 20 }}>
          <button className={`btn ${tab === "articles" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => setTab("articles")}>Articles</button>
          <button className={`btn ${tab === "mouvements" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => setTab("mouvements")}>Mouvements</button>
        </div>

        {tab === "articles" && (
          <>
            <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
              <input className="form-input" placeholder="Rechercher…" style={{ maxWidth: 280 }} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              <select className="form-select" style={{ maxWidth: 170 }} value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c === "TOUS" ? "Toutes catégories" : getCategorieLabel(c)}</option>)}
              </select>
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Référence</th>
                    <th>Article</th>
                    <th>Catégorie</th>
                    <th>Unité</th>
                    <th>Stock</th>
                    <th>Seuil</th>
                    <th>Fournisseur</th>
                    <th style={{ width: 100 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={8} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Chargement…</td></tr>
                  ) : articles.length === 0 ? (
                    <tr><td colSpan={8}>
                      <div className="empty-state">
                        <div className="empty-state-icon"><Icon path="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" size={24} /></div>
                        <div className="empty-state-title">Aucun article en stock</div>
                        <div className="empty-state-desc">Ajoutez vos matières premières et fournitures.</div>
                      </div>
                    </td></tr>
                  ) : articles.map((a: any) => {
                    const lowStock = a.seuilMinimum > 0 && a.stockActuel < a.seuilMinimum;
                    return (
                      <tr key={a.id}>
                        <td>
                          <Link href={`/stock/${a.id}`} style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12, color: "var(--primary)" }}>
                            {a.reference}
                          </Link>
                        </td>
                        <td style={{ fontWeight: 500 }}>
                          <Link href={`/stock/${a.id}`} style={{ color: "inherit", textDecoration: "none" }}>
                            {a.nom}
                          </Link>
                        </td>
                        <td><Badge label={getCategorieLabel(a.categorie)} color="gray" /></td>
                        <td style={{ fontSize: 12 }}>{getUniteLabel(a.unite)}</td>
                        <td>
                          <span style={{ fontWeight: 600, color: lowStock ? "#DC2626" : "var(--foreground)" }}>
                            {a.stockActuel}
                          </span>
                          {lowStock && <span style={{ marginLeft: 6, fontSize: 11, color: "#DC2626" }}>⚠ Bas</span>}
                        </td>
                        <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{a.seuilMinimum || "—"}</td>
                        <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{a.fournisseur?.nom || "—"}</td>
                        <td>
                          <div className="flex gap-2">
                            <Link href={`/stock/${a.id}`} className="btn btn-ghost btn-sm" title="Détail et historique">
                              <Icon path="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                            </Link>
                            <button className="btn btn-secondary btn-sm" onClick={() => setShowMvtModal(a.id)} title="Ajouter mouvement">
                              <Icon path="M12 5v14M5 12h14" />
                            </button>
                            <button className="btn btn-ghost btn-sm" style={{ color: "#DC2626" }} onClick={async () => { await deleteArticle(a.id); load(); }} title="Supprimer">
                              <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </button>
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

        {tab === "mouvements" && (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Article</th>
                  <th>Type</th>
                  <th>Quantité</th>
                  <th>Référence</th>
                  <th>Utilisateur</th>
                </tr>
              </thead>
              <tbody>
                {mouvements.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Aucun mouvement</td></tr>
                ) : mouvements.map((m: any) => (
                  <tr key={m.id}>
                    <td style={{ fontSize: 12 }}>{new Date(m.createdAt).toLocaleDateString("fr-FR")} {new Date(m.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</td>
                    <td style={{ fontWeight: 500 }}>{m.article.nom}<span style={{ fontSize: 11, color: "var(--muted-foreground)", marginLeft: 6 }}>{m.article.reference}</span></td>
                    <td><Badge label={m.type} color={m.quantite > 0 ? "green" : "red"} /></td>
                    <td style={{ fontWeight: 600, color: m.quantite > 0 ? "#16A34A" : "#DC2626" }}>{m.quantite > 0 ? "+" : ""}{m.quantite} {getUniteLabel(m.article.unite)}</td>
                    <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{m.reference || "—"}</td>
                    <td style={{ fontSize: 12 }}>{m.user.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {showModal && <ArticleModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
        {showMvtModal && <MvtModal articleId={showMvtModal} userId={(session?.user as any)?.id || ""} onClose={() => setShowMvtModal(null)} onSaved={() => { setShowMvtModal(null); load(); }} />}
      </main>
    </>
  );
}

function ArticleModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ reference: "", nom: "", categorie: "TISSU", unite: "METRE", seuilMinimum: 0, emplacement: "", description: "" });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await createArticle(form);
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Nouvel article</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Référence *</label>
                <input className="form-input" required value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="ART-001" />
              </div>
              <div className="form-group">
                <label className="form-label">Nom *</label>
                <input className="form-input" required value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Tissu coton blanc" />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Catégorie</label>
                <select className="form-select" value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })}>
                  {CATEGORIES.filter((c) => c !== "TOUS").map((c) => <option key={c} value={c}>{getCategorieLabel(c)}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Unité</label>
                <select className="form-select" value={form.unite} onChange={(e) => setForm({ ...form, unite: e.target.value })}>
                  {UNITES.map((u) => <option key={u} value={u}>{getUniteLabel(u)}</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Seuil minimum</label>
                <input className="form-input" type="number" min={0} value={form.seuilMinimum} onChange={(e) => setForm({ ...form, seuilMinimum: Number(e.target.value) })} />
              </div>
              <div className="form-group">
                <label className="form-label">Emplacement</label>
                <input className="form-input" value={form.emplacement} onChange={(e) => setForm({ ...form, emplacement: e.target.value })} placeholder="Étagère A3" />
              </div>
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

function MvtModal({ articleId, userId, onClose, onSaved }: { articleId: string; userId: string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ type: "ENTREE", quantite: 0, motif: "", reference: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await createMouvement({
      articleId,
      type: form.type,
      quantite: form.quantite,
      motif: form.motif,
      reference: form.reference,
      userId,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error || "Erreur lors du mouvement.");
      return;
    }
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div className="modal-title">Nouveau mouvement</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div style={{ marginBottom: 14, padding: "8px 12px", background: "#FEE2E2", color: "#DC2626", borderRadius: 6, fontSize: 13 }}>
                {error}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Type</label>
              <select className="form-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="ENTREE">Entrée</option>
                <option value="SORTIE">Sortie</option>
                <option value="AJUSTEMENT">Ajustement</option>
                <option value="RETOUR">Retour</option>
                <option value="INVENTAIRE">Inventaire</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Quantité *</label>
              <input className="form-input" type="number" step="0.01" required value={form.quantite || ""} onChange={(e) => setForm({ ...form, quantite: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Motif</label>
              <input className="form-input" value={form.motif} onChange={(e) => setForm({ ...form, motif: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Référence</label>
              <input className="form-input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="OF-2026-0001" />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
