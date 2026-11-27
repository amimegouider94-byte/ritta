"use client";

import { use, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getArticle, createMouvement } from "@/actions/stock";
import { getCategorieLabel, getUniteLabel, formatMillimes, formatDate } from "@/lib/utils";
import { useSession } from "next-auth/react";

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

function getMvtBadgeColor(type: string): string {
  switch (type) {
    case "ENTREE":
    case "RECEPTION":
    case "RETOUR":
      return "green";
    case "SORTIE":
    case "COUPE_OF":
      return "red";
    case "AJUSTEMENT":
    case "INVENTAIRE":
      return "blue";
    default:
      return "gray";
  }
}

export default function ArticleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const articleId = resolvedParams.id;
  const { data: session } = useSession();

  const [article, setArticle] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showMvtModal, setShowMvtModal] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const data = await getArticle(articleId);
    setArticle(data);
    setLoading(false);
  }, [articleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <>
        <Topbar title="Fiche Article" />
        <main className="page-content" style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 300 }}>
          <div style={{ color: "var(--muted-foreground)" }}>Chargement de la fiche article…</div>
        </main>
      </>
    );
  }

  if (!article) {
    return (
      <>
        <Topbar title="Article introuvable" />
        <main className="page-content">
          <div className="empty-state">
            <div className="empty-state-title">Article introuvable</div>
            <div className="empty-state-desc">Cet article n'existe pas ou a été archivé.</div>
            <Link href="/stock" className="btn btn-primary" style={{ marginTop: 16 }}>
              Retour au stock
            </Link>
          </div>
        </main>
      </>
    );
  }

  const isLowStock = article.seuilMinimum > 0 && article.stockActuel < article.seuilMinimum;
  const mouvements = article.mouvements || [];
  const totalEntrees = mouvements
    .filter((m: any) => m.quantite > 0)
    .reduce((sum: number, m: any) => sum + m.quantite, 0);
  const totalSorties = mouvements
    .filter((m: any) => m.quantite < 0)
    .reduce((sum: number, m: any) => sum + Math.abs(m.quantite), 0);

  return (
    <>
      <Topbar title={`Article : ${article.nom}`} subtitle={article.reference} />
      <main className="page-content">
        {/* Navigation & Header */}
        <div style={{ marginBottom: 16 }}>
          <Link href="/stock" className="btn btn-secondary btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Icon path="M19 12H5M12 19l-7-7 7-7" /> Retour au stock
          </Link>
        </div>

        <div className="page-header" style={{ marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <h1 className="page-title" style={{ margin: 0 }}>{article.nom}</h1>
              <Badge label={getCategorieLabel(article.categorie)} color="brand" />
              <Badge label={getUniteLabel(article.unite)} color="gray" />
            </div>
            <p className="page-subtitle" style={{ marginTop: 4 }}>
              Réf : <span style={{ fontFamily: "monospace", fontWeight: 600 }}>{article.reference}</span>
              {article.emplacement && <> • Emplacement : <strong>{article.emplacement}</strong></>}
              {article.laize && <> • Laize : <strong>{article.laize} cm</strong></>}
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowMvtModal(true)}>
            <Icon path="M12 5v14M5 12h14" /> Nouveau mouvement
          </button>
        </div>

        {/* KPIs */}
        <div className="kpi-grid" style={{ marginBottom: 28 }}>
          <div className="kpi-card">
            <div className={`kpi-icon ${isLowStock ? "red" : "green"}`}>
              <Icon path="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" size={20} />
            </div>
            <div>
              <div className="kpi-label">Stock Actuel (D-002)</div>
              <div className="kpi-value" style={{ color: isLowStock ? "#DC2626" : "inherit" }}>
                {article.stockActuel} <span style={{ fontSize: 13, fontWeight: 400 }}>{getUniteLabel(article.unite)}</span>
              </div>
              {isLowStock && <div className="kpi-sub" style={{ color: "#DC2626" }}>⚠ Inférieur au seuil ({article.seuilMinimum})</div>}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon brand">
              <Icon path="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" size={20} />
            </div>
            <div>
              <div className="kpi-label">Seuil Minimum</div>
              <div className="kpi-value">{article.seuilMinimum || 0}</div>
              <div className="kpi-sub">Alerte de réapprovisionnement</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon green">
              <Icon path="M5 10l7-7m0 0l7 7m-7-7v18" size={20} />
            </div>
            <div>
              <div className="kpi-label">Total Entrées</div>
              <div className="kpi-value">+{totalEntrees}</div>
              <div className="kpi-sub">Historique enregistré</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon orange">
              <Icon path="M19 14l-7 7m0 0l-7-7m7 7V3" size={20} />
            </div>
            <div>
              <div className="kpi-label">Total Sorties</div>
              <div className="kpi-value">-{totalSorties}</div>
              <div className="kpi-sub">Coupes & consommations</div>
            </div>
          </div>
        </div>

        {/* Détails supplémentaires & Fournisseur */}
        <div className="card" style={{ marginBottom: 28, padding: 20 }}>
          <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Informations générales</h2>
          <div className="grid-3" style={{ fontSize: 13 }}>
            <div>
              <span style={{ color: "var(--muted-foreground)" }}>Fournisseur : </span>
              <strong>{article.fournisseur?.nom || "Aucun"}</strong>
            </div>
            <div>
              <span style={{ color: "var(--muted-foreground)" }}>Description : </span>
              <span>{article.description || "Aucune description"}</span>
            </div>
            <div>
              <span style={{ color: "var(--muted-foreground)" }}>Dernière mise à jour : </span>
              <span>{formatDate(article.updatedAt)}</span>
            </div>
          </div>
        </div>

        {/* Historique des mouvements */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h2 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>Historique des mouvements de stock</h2>
              <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: "2px 0 0" }}>
                Source unique de vérité pour le calcul du stock en temps réel (D-002)
              </p>
            </div>
            <span style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
              {mouvements.length} mouvement{mouvements.length > 1 ? "s" : ""}
            </span>
          </div>

          <div className="table-wrapper" style={{ margin: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Date & Heure</th>
                  <th>Type</th>
                  <th>Variation</th>
                  <th>Stock avant → après</th>
                  <th>Coût unitaire</th>
                  <th>Référence</th>
                  <th>Motif</th>
                  <th>Opérateur</th>
                </tr>
              </thead>
              <tbody>
                {mouvements.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>
                      Aucun mouvement enregistré pour cet article.
                    </td>
                  </tr>
                ) : (
                  mouvements.map((m: any) => {
                    const isPositive = m.quantite > 0;
                    const stockApres = m.quantiteAvant + m.quantite;

                    return (
                      <tr key={m.id}>
                        <td style={{ fontSize: 12, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>
                          {new Date(m.createdAt).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td>
                          <Badge label={m.type} color={getMvtBadgeColor(m.type)} />
                        </td>
                        <td style={{ fontWeight: 600, color: isPositive ? "#16A34A" : "#DC2626" }}>
                          {isPositive ? `+${m.quantite}` : m.quantite}
                        </td>
                        <td style={{ fontSize: 13 }}>
                          <span style={{ color: "var(--muted-foreground)" }}>{m.quantiteAvant}</span>
                          {" → "}
                          <strong style={{ color: stockApres < 0 ? "#DC2626" : "inherit" }}>{stockApres}</strong>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {m.coutUnitaire > 0 ? formatMillimes(m.coutUnitaire) : "—"}
                        </td>
                        <td>
                          {m.reference ? (
                            <span style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 500 }}>
                              {m.reference}
                            </span>
                          ) : (
                            <span style={{ color: "var(--muted-foreground)" }}>—</span>
                          )}
                        </td>
                        <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
                          {m.motif || "—"}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {m.user?.name || "Système"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal de création de mouvement */}
        {showMvtModal && (
          <DetailMvtModal
            articleId={articleId}
            userId={session?.user?.id || ""}
            onClose={() => setShowMvtModal(false)}
            onSaved={() => {
              setShowMvtModal(false);
              loadData();
            }}
          />
        )}
      </main>
    </>
  );
}

function DetailMvtModal({
  articleId,
  userId,
  onClose,
  onSaved,
}: {
  articleId: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    type: "ENTREE",
    quantite: 0,
    coutUnitaire: 0,
    motif: "",
    reference: "",
  });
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
      coutUnitaire: form.coutUnitaire > 0 ? Math.round(form.coutUnitaire * 1000) : 0,
      motif: form.motif,
      reference: form.reference,
      userId,
    });

    setSaving(false);
    if (!res.success) {
      setError(res.error || "Erreur lors de l'enregistrement du mouvement.");
      return;
    }

    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div className="modal-title">Nouveau mouvement de stock</div>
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
              <label className="form-label">Type de mouvement *</label>
              <select
                className="form-select"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="ENTREE">Entrée de stock (+)</option>
                <option value="SORTIE">Sortie de stock (-)</option>
                <option value="RETOUR">Retour de matière (+)</option>
                <option value="COUPE_OF">Coupe / Consommation OF (-)</option>
                <option value="AJUSTEMENT">Ajustement inventaire (±)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Quantité *</label>
              <input
                className="form-input"
                type="number"
                step="0.01"
                required
                value={form.quantite || ""}
                onChange={(e) => setForm({ ...form, quantite: Number(e.target.value) })}
                placeholder="Ex: 5"
              />
              <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
                Le signe est normalisé automatiquement selon le type (les sorties seront soustraites).
              </span>
            </div>
            <div className="form-group">
              <label className="form-label">Coût unitaire (TND, optionnel)</label>
              <input
                className="form-input"
                type="number"
                step="0.001"
                value={form.coutUnitaire || ""}
                onChange={(e) => setForm({ ...form, coutUnitaire: Number(e.target.value) })}
                placeholder="Ex: 12.500"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Référence du document</label>
              <input
                className="form-input"
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder="Ex: OF-2026-0004, BC-2026-0012"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Motif ou observation</label>
              <input
                className="form-input"
                value={form.motif}
                onChange={(e) => setForm({ ...form, motif: e.target.value })}
                placeholder="Ex: Réception rouleau tissu"
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer le mouvement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
