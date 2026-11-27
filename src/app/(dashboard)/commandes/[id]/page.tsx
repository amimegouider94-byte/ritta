"use client";

import { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { Topbar } from "@/components/layout/Navigation";
import {
  getCommande,
  updateStatutCommande,
  creerOFDepuisCommande,
  genererFactureDepuisCommande,
  deleteCommande,
} from "@/actions/commandes";
import { formatMillimesShort, formatDate, getStatutBadge } from "@/lib/utils";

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

const STATUT_LABELS: Record<string, string> = {
  EN_ATTENTE: "En attente",
  EN_COURS: "En cours",
  TERMINE: "Terminée",
  BLOQUE: "Bloquée",
};

const ETAPE_LABELS: Record<string, string> = {
  COUPE: "Coupe",
  MONTAGE: "Montage",
  FINITION: "Finition",
  REPASSAGE: "Repassage",
  CONTROLE_QUALITE: "Contrôle qualité",
  EMBALLAGE: "Emballage",
};

// Modal de création d'OF
function OFModal({
  commandeId,
  onClose,
  onSaved,
}: {
  commandeId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ modeleNom: "", quantite: 1, taille: "", notes: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await creerOFDepuisCommande({
      commandeId,
      modeleNom: form.modeleNom,
      quantite: form.quantite,
      taille: form.taille || null,
      notes: form.notes || null,
    });
    setLoading(false);
    if (res.success) {
      onSaved();
    } else {
      setError(res.error || "Erreur");
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h2 className="modal-title">Créer un ordre de fabrication</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group">
            <label className="form-label">Modèle *</label>
            <input
              className="form-input"
              required
              value={form.modeleNom}
              onChange={(e) => setForm({ ...form, modeleNom: e.target.value })}
              placeholder="ex : Robe de soirée"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Quantité *</label>
            <input
              className="form-input"
              type="number"
              min={1}
              required
              value={form.quantite}
              onChange={(e) => setForm({ ...form, quantite: parseInt(e.target.value) || 1 })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Taille</label>
            <input
              className="form-input"
              value={form.taille}
              onChange={(e) => setForm({ ...form, taille: e.target.value })}
              placeholder="S, M, L, XL…"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea
              className="form-textarea"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
            />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Création…" : "Créer l'OF"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CommandeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [commande, setCommande] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showOFModal, setShowOFModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await getCommande(id);
    setCommande(data);
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function changerStatut(statut: string) {
    setActionLoading(true);
    const res = await updateStatutCommande(id, statut);
    if (res.success) {
      setMessage({ type: "success", text: `Statut mis à jour : ${statut}` });
      await load();
    } else {
      setMessage({ type: "error", text: res.error || "Erreur" });
    }
    setActionLoading(false);
  }

  async function genererFacture() {
    setActionLoading(true);
    const res = await genererFactureDepuisCommande(id);
    setActionLoading(false);
    if (res.success) {
      setMessage({ type: "success", text: "Facture générée avec succès." });
      await load();
    } else if (res.existing) {
      setMessage({ type: "error", text: res.error || "Une facture existe déjà." });
    } else {
      setMessage({ type: "error", text: res.error || "Erreur lors de la génération." });
    }
  }

  async function supprimer() {
    if (!confirm("Supprimer cette commande ? Cette action est irréversible.")) return;
    setActionLoading(true);
    const res = await deleteCommande(id);
    setActionLoading(false);
    if (res.success) router.push("/commandes");
    else setMessage({ type: "error", text: res.error || "Erreur" });
  }

  if (loading) return <><Topbar title="Commande" /><main className="page-content"><p>Chargement…</p></main></>;
  if (!commande) return <><Topbar title="Commande" /><main className="page-content"><p>Commande introuvable.</p></main></>;

  const statut = getStatutBadge(commande.statut);
  const factures = commande.factures ?? [];
  const ofs = commande.ordresFabrication ?? [];
  const factureExistante = factures.find((f: any) => f.type === "FACTURE" && !f.deletedAt);

  return (
    <>
      <Topbar title={`Commande ${commande.numero}`} />
      <main className="page-content">
        {/* En-tête */}
        <div className="page-header" style={{ marginBottom: 24 }}>
          <div>
            <button className="btn btn-ghost btn-sm" onClick={() => router.push("/commandes")} style={{ marginBottom: 8 }}>
              <Icon path="M15 18l-6-6 6-6" /> Retour
            </button>
            <h1 className="page-title">{commande.numero}</h1>
            <p className="page-subtitle">
              Client : <strong>{commande.client?.nom} {commande.client?.prenom || ""}</strong>
              {commande.client?.telephone && <span> · {commande.client.telephone}</span>}
            </p>
          </div>
          <div className="flex gap-2 items-start">
            <Badge label={statut.label} color={statut.color} />
          </div>
        </div>

        {message && (
          <div className={`alert alert-${message.type}`} style={{ marginBottom: 16 }}>
            {message.text}
            <button className="btn btn-ghost btn-sm" onClick={() => setMessage(null)} style={{ marginLeft: 8 }}>✕</button>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
          {/* Infos commande */}
          <div className="card">
            <div className="card-header"><h3 className="card-title">Informations</h3></div>
            <div className="card-body">
              <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 16px" }}>
                <dt style={{ color: "var(--muted-foreground)", fontSize: 12 }}>Type</dt>
                <dd style={{ fontWeight: 500 }}>{commande.type}</dd>
                <dt style={{ color: "var(--muted-foreground)", fontSize: 12 }}>Livraison prévue</dt>
                <dd>{formatDate(commande.dateLivraisonPrev) || "—"}</dd>
                <dt style={{ color: "var(--muted-foreground)", fontSize: 12 }}>Total HT</dt>
                <dd>{formatMillimesShort(commande.totalHtMillimes)}</dd>
                <dt style={{ color: "var(--muted-foreground)", fontSize: 12 }}>TVA</dt>
                <dd>{formatMillimesShort(commande.tvaMillimes)}</dd>
                <dt style={{ color: "var(--muted-foreground)", fontSize: 12 }}>Total TTC</dt>
                <dd style={{ fontWeight: 700, fontSize: 15 }}>{formatMillimesShort(commande.totalTtcMillimes)}</dd>
              </dl>
              {commande.notes && (
                <p style={{ marginTop: 12, fontSize: 13, color: "var(--muted-foreground)", borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                  {commande.notes}
                </p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="card">
            <div className="card-header"><h3 className="card-title">Actions</h3></div>
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {commande.statut === "BROUILLON" && (
                <button className="btn btn-primary" disabled={actionLoading} onClick={() => changerStatut("CONFIRMEE")}>
                  <Icon path="M5 13l4 4L19 7" /> Confirmer la commande
                </button>
              )}
              {commande.statut === "PRETE" && (
                <button className="btn btn-primary" disabled={actionLoading} onClick={() => changerStatut("LIVREE")}>
                  <Icon path="M20 6L9 17l-5-5" /> Marquer comme livrée
                </button>
              )}
              {["CONFIRMEE", "EN_PRODUCTION"].includes(commande.statut) && (
                <button className="btn btn-secondary" disabled={actionLoading} onClick={() => setShowOFModal(true)}>
                  <Icon path="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                  Créer un OF
                </button>
              )}
              {["CONFIRMEE", "EN_PRODUCTION", "PRETE"].includes(commande.statut) && (
                <button
                  className={`btn ${factureExistante ? "btn-ghost" : "btn-secondary"}`}
                  disabled={actionLoading || !!factureExistante}
                  onClick={genererFacture}
                  title={factureExistante ? `Facture existante : ${factureExistante.numero}` : ""}
                >
                  <Icon path="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z" />
                  {factureExistante ? `Facture : ${factureExistante.numero}` : "Générer la facture"}
                </button>
              )}
              {factureExistante && (
                <a
                  href={`/api/pdf/facture/${factureExistante.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                  id="btn-download-pdf"
                >
                  <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
                  Télécharger PDF Facture
                </a>
              )}
              {!["LIVREE", "ANNULEE"].includes(commande.statut) && (
                <button className="btn btn-ghost" style={{ color: "#DC2626", marginTop: 8 }} disabled={actionLoading} onClick={supprimer}>
                  <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  Supprimer
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Lignes de commande */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header"><h3 className="card-title">Lignes ({commande.lignes?.length ?? 0})</h3></div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Modèle</th>
                  <th>Taille</th>
                  <th style={{ textAlign: "right" }}>Qté</th>
                  <th style={{ textAlign: "right" }}>PU HT</th>
                  <th style={{ textAlign: "right" }}>Remise</th>
                  <th style={{ textAlign: "right" }}>Total HT</th>
                </tr>
              </thead>
              <tbody>
                {(commande.lignes ?? []).map((l: any) => (
                  <tr key={l.id}>
                    <td>{l.description}</td>
                    <td>{l.modele?.nom || "—"}</td>
                    <td>{l.taille || "—"}</td>
                    <td style={{ textAlign: "right" }}>{l.quantite}</td>
                    <td style={{ textAlign: "right" }}>{formatMillimesShort(l.prixUnitaireHt)}</td>
                    <td style={{ textAlign: "right" }}>{l.remisePct ? `${l.remisePct}%` : "—"}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMillimesShort(l.totalHtMillimes)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6} style={{ textAlign: "right", fontWeight: 600, padding: "10px 12px" }}>Total HT</td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>{formatMillimesShort(commande.totalHtMillimes)}</td>
                </tr>
                <tr>
                  <td colSpan={6} style={{ textAlign: "right", color: "var(--muted-foreground)", padding: "4px 12px" }}>TVA ({commande.lignes?.[0]?.tvaPct ?? 19}%)</td>
                  <td style={{ textAlign: "right" }}>{formatMillimesShort(commande.tvaMillimes)}</td>
                </tr>
                <tr>
                  <td colSpan={6} style={{ textAlign: "right", fontWeight: 700, padding: "10px 12px", fontSize: 15 }}>Total TTC</td>
                  <td style={{ textAlign: "right", fontWeight: 700, fontSize: 15 }}>{formatMillimesShort(commande.totalTtcMillimes)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Ordres de fabrication */}
        {ofs.length > 0 && (
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header"><h3 className="card-title">Ordres de fabrication ({ofs.length})</h3></div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Modèle</th>
                    <th style={{ textAlign: "right" }}>Qté</th>
                    <th>Statut</th>
                    <th>Avancement</th>
                  </tr>
                </thead>
                <tbody>
                  {ofs.map((of: any) => {
                    const etapes = of.etapes ?? [];
                    const terminees = etapes.filter((e: any) => e.statut === "TERMINE").length;
                    const pct = etapes.length > 0 ? Math.round((terminees / etapes.length) * 100) : 0;
                    const ofStatut = getStatutBadge(of.statut);
                    return (
                      <tr key={of.id}>
                        <td><span style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>{of.numero}</span></td>
                        <td>{of.modeleNom}{of.taille && <span style={{ color: "var(--muted-foreground)" }}> · {of.taille}</span>}</td>
                        <td style={{ textAlign: "right" }}>{of.quantite}</td>
                        <td><Badge label={ofStatut.label} color={ofStatut.color} /></td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ flex: 1, background: "var(--border)", borderRadius: 4, height: 6 }}>
                              <div style={{ width: `${pct}%`, background: "var(--primary)", borderRadius: 4, height: "100%" }} />
                            </div>
                            <span style={{ fontSize: 12, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>
                              {terminees}/{etapes.length} étapes
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Factures */}
        {factures.length > 0 && (
          <div className="card">
            <div className="card-header"><h3 className="card-title">Factures ({factures.length})</h3></div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th style={{ textAlign: "right" }}>Total TTC</th>
                    <th style={{ textAlign: "right" }}>Net à payer</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {factures.map((f: any) => {
                    const fStatut = getStatutBadge(f.statut);
                    return (
                      <tr key={f.id}>
                        <td><span style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>{f.numero}</span></td>
                        <td><Badge label={f.type} color="gray" /></td>
                        <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{formatDate(f.dateEmission)}</td>
                        <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMillimesShort(f.totalTtcMillimes)}</td>
                        <td style={{ textAlign: "right" }}>{formatMillimesShort(f.netAPayerMillimes)}</td>
                        <td><Badge label={fStatut.label} color={fStatut.color} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {showOFModal && (
          <OFModal
            commandeId={id}
            onClose={() => setShowOFModal(false)}
            onSaved={() => { setShowOFModal(false); load(); }}
          />
        )}
      </main>
    </>
  );
}
