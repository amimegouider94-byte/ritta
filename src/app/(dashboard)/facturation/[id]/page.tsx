"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getFacture, addPaiement } from "@/actions/facturation";
import { formatMillimes, formatDateShort, getStatutBadge } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d={path} />
    </svg>
  );
}

export default function FactureDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [facture, setFacture] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPayModal, setShowPayModal] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const data = await getFacture(id);
    setFacture(data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <>
        <Topbar title="Facture" subtitle="Chargement..." />
        <main className="page-content">
          <div style={{ textAlign: "center", padding: 60, color: "var(--muted-foreground)" }}>
            Chargement de la facture…
          </div>
        </main>
      </>
    );
  }

  if (!facture) {
    return (
      <>
        <Topbar title="Facture introuvable" />
        <main className="page-content">
          <div className="card" style={{ textAlign: "center", padding: 40 }}>
            <h2 style={{ marginBottom: 12, fontSize: 18 }}>Document introuvable</h2>
            <p style={{ color: "var(--muted-foreground)", marginBottom: 20 }}>
              Cette facture n&#39;existe pas ou a été supprimée.
            </p>
            <Link href="/facturation" className="btn btn-secondary">
              ← Retour à la liste des factures
            </Link>
          </div>
        </main>
      </>
    );
  }

  const badge = getStatutBadge(facture.statut);
  const soldeDu = Math.max(0, facture.totalTtcMillimes - (facture.totalPayeMillimes || 0));

  return (
    <>
      <Topbar
        title={`Facture ${facture.numero}`}
        subtitle={`Client : ${facture.client.nom} ${facture.client.prenom || ""}`}
      />
      <main className="page-content">
        {/* Header Actions */}
        <div className="page-header" style={{ marginBottom: 24 }}>
          <div>
            <div className="flex items-center gap-3" style={{ marginBottom: 6 }}>
              <Link href="/facturation" className="btn btn-ghost btn-sm" style={{ padding: "4px 8px" }}>
                ← Retour
              </Link>
              <h1 className="page-title" style={{ fontSize: 22, margin: 0 }}>
                {facture.numero}
              </h1>
              <span className={`badge badge-${badge.color}`}>{badge.label}</span>
            </div>
            <p className="page-subtitle">
              Émise le {formatDateShort(facture.dateEmission)}
              {facture.dateEcheance ? ` • Échéance le ${formatDateShort(facture.dateEcheance)}` : ""}
            </p>
          </div>

          <div className="flex gap-2">
            <a
              href={`/api/pdf/facture/${facture.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              id="btn-download-pdf"
            >
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Télécharger PDF
            </a>
            {soldeDu > 0 && (
              <button className="btn btn-secondary" onClick={() => setShowPayModal(true)}>
                <Icon path="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                Encaisser un paiement
              </button>
            )}
          </div>
        </div>

        {/* KPIs */}
        <div className="kpi-grid" style={{ marginBottom: 24 }}>
          <div className="kpi-card">
            <div className="kpi-icon brand">
              <Icon path="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" size={20} />
            </div>
            <div>
              <div className="kpi-label">Total HT</div>
              <div className="kpi-value">{formatMillimes(facture.totalHtMillimes)}</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon brand">
              <Icon path="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" size={20} />
            </div>
            <div>
              <div className="kpi-label">Total TTC</div>
              <div className="kpi-value">{formatMillimes(facture.totalTtcMillimes)}</div>
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-icon green">
              <Icon path="M22 11.08V12a10 10 0 1 1-5.93-9.14" size={20} />
            </div>
            <div>
              <div className="kpi-label">Montant Payé</div>
              <div className="kpi-value" style={{ color: "#16A34A" }}>
                {formatMillimes(facture.totalPayeMillimes)}
              </div>
            </div>
          </div>

          <div className="kpi-card">
            <div className={`kpi-icon ${soldeDu > 0 ? "red" : "gray"}`}>
              <Icon path="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" size={20} />
            </div>
            <div>
              <div className="kpi-label">Reste à payer</div>
              <div className="kpi-value" style={{ color: soldeDu > 0 ? "#DC2626" : "inherit" }}>
                {formatMillimes(soldeDu)}
              </div>
            </div>
          </div>
        </div>

        {/* Détail Client & Informations */}
        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Informations Client
            </h3>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div>
                <strong>Nom : </strong>
                <Link href={`/clients/${facture.client.id}`} style={{ color: "var(--brand-primary)", textDecoration: "underline" }}>
                  {facture.client.nom} {facture.client.prenom || ""}
                </Link>
              </div>
              {facture.client.telephone && (
                <div><strong>Téléphone : </strong>{facture.client.telephone}</div>
              )}
              {facture.client.email && (
                <div><strong>Email : </strong>{facture.client.email}</div>
              )}
              {facture.client.adresse && (
                <div><strong>Adresse : </strong>{facture.client.adresse}</div>
              )}
              {facture.client.matriculeFiscal && (
                <div><strong>Matricule Fiscal : </strong>{facture.client.matriculeFiscal}</div>
              )}
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Détails fiscaux & Document
            </h3>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Type : </strong>{facture.type}</div>
              <div><strong>Date d&#39;émission : </strong>{formatDateShort(facture.dateEmission)}</div>
              <div><strong>Date d&#39;échéance : </strong>{formatDateShort(facture.dateEcheance)}</div>
              <div><strong>Timbre Fiscal légal : </strong>{formatMillimes(facture.timbreMillimes)}</div>
              {facture.notes && (
                <div style={{ marginTop: 8, padding: 8, background: "var(--muted)", borderRadius: 6 }}>
                  <strong>Notes : </strong>{facture.notes}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tableau des Lignes */}
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
            Lignes de facturation
          </h3>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Désignation</th>
                  <th style={{ textAlign: "right" }}>Quantité</th>
                  <th style={{ textAlign: "right" }}>Prix Unit. HT</th>
                  <th style={{ textAlign: "right" }}>TVA</th>
                  <th style={{ textAlign: "right" }}>Total HT</th>
                </tr>
              </thead>
              <tbody>
                {facture.lignes.map((l: any) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 500 }}>{l.designation}</td>
                    <td style={{ textAlign: "right" }}>{l.quantite}</td>
                    <td style={{ textAlign: "right" }}>{formatMillimes(l.prixUnitHtMillimes)}</td>
                    <td style={{ textAlign: "right" }}>{l.tvaPct ?? 19}%</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMillimes(l.totalHtMillimes)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right", fontWeight: 600, padding: "8px 12px" }}>Total HT :</td>
                  <td style={{ textAlign: "right", fontWeight: 600 }}>{formatMillimes(facture.totalHtMillimes)}</td>
                </tr>
                <tr>
                  <td colSpan={4} style={{ textAlign: "right", color: "var(--muted-foreground)", padding: "4px 12px" }}>Total TVA :</td>
                  <td style={{ textAlign: "right" }}>{formatMillimes(facture.tvaMillimes)}</td>
                </tr>
                {facture.timbreMillimes > 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "right", color: "var(--muted-foreground)", padding: "4px 12px" }}>Droit de timbre fiscal :</td>
                    <td style={{ textAlign: "right" }}>{formatMillimes(facture.timbreMillimes)}</td>
                  </tr>
                )}
                <tr>
                  <td colSpan={4} style={{ textAlign: "right", fontWeight: 700, padding: "8px 12px", fontSize: 14, color: "var(--brand-primary)" }}>Total TTC :</td>
                  <td style={{ textAlign: "right", fontWeight: 700, fontSize: 14, color: "var(--brand-primary)" }}>{formatMillimes(facture.totalTtcMillimes)}</td>
                </tr>
                {facture.totalPayeMillimes > 0 && (
                  <>
                    <tr>
                      <td colSpan={4} style={{ textAlign: "right", color: "#16A34A", padding: "4px 12px" }}>Montant réglé :</td>
                      <td style={{ textAlign: "right", color: "#16A34A", fontWeight: 600 }}>- {formatMillimes(facture.totalPayeMillimes)}</td>
                    </tr>
                    <tr>
                      <td colSpan={4} style={{ textAlign: "right", fontWeight: 700, padding: "6px 12px", color: soldeDu > 0 ? "#DC2626" : "inherit" }}>Solde restant dû :</td>
                      <td style={{ textAlign: "right", fontWeight: 700, color: soldeDu > 0 ? "#DC2626" : "inherit" }}>{formatMillimes(soldeDu)}</td>
                    </tr>
                  </>
                )}
              </tfoot>
            </table>
          </div>
        </div>

        {/* Historique des Règlements */}
        <div className="card">
          <div className="section-header">
            <h3 style={{ fontSize: 15, fontWeight: 700 }}>
              Historique des règlements ({facture.paiements?.length || 0})
            </h3>
            {soldeDu > 0 && (
              <button className="btn btn-secondary btn-sm" onClick={() => setShowPayModal(true)}>
                + Ajouter règlement
              </button>
            )}
          </div>

          {facture.paiements && facture.paiements.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Mode</th>
                    <th>Référence</th>
                    <th>Notes</th>
                    <th style={{ textAlign: "right" }}>Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {facture.paiements.map((p: any) => (
                    <tr key={p.id}>
                      <td style={{ fontSize: 13 }}>{formatDateShort(p.dateReglement)}</td>
                      <td><span className="badge badge-gray">{p.mode}</span></td>
                      <td style={{ fontSize: 13 }}>{p.reference || "—"}</td>
                      <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{p.notes || "—"}</td>
                      <td style={{ textAlign: "right", fontWeight: 600, color: "#16A34A" }}>
                        {formatMillimes(p.montantMillimes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: "var(--muted-foreground)", fontSize: 13 }}>
              Aucun règlement enregistré pour cette facture.
            </p>
          )}
        </div>
      </main>

      {/* Modal Paiement rapide */}
      {showPayModal && (
        <PayModal
          factureId={facture.id}
          soldeDu={soldeDu}
          onClose={() => setShowPayModal(false)}
          onSaved={() => {
            setShowPayModal(false);
            loadData();
          }}
        />
      )}
    </>
  );
}

function PayModal({
  factureId,
  soldeDu,
  onClose,
  onSaved,
}: {
  factureId: string;
  soldeDu: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [montant, setMontant] = useState(soldeDu / 1000);
  const [mode, setMode] = useState("ESPECES");
  const [ref, setRef] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await addPaiement({
      factureId,
      montantMillimes: Math.round(Number(montant) * 1000),
      mode,
      reference: ref || undefined,
    });
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2 className="modal-title">Encaisser un paiement</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Montant (TND)</label>
            <input
              type="number"
              step="0.001"
              className="form-input"
              value={montant}
              onChange={(e) => setMontant(Number(e.target.value))}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mode de règlement</label>
            <select className="form-select" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="ESPECES">Espèces</option>
              <option value="CHEQUE">Chèque</option>
              <option value="VIREMENT">Virement bancaire</option>
              <option value="CARTE">Carte bancaire</option>
              <option value="TRAITE">Traite</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Référence (N° chèque, virement…)</label>
            <input className="form-input" value={ref} onChange={(e) => setRef(e.target.value)} />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Enregistrement…" : "Confirmer l'encaissement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
