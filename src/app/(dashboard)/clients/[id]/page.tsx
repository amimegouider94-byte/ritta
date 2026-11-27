"use client";

import { use, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getClient, addMesure, deleteMesure, type ClientDetail } from "@/actions/clients";
import { formatMillimes, formatDate, getStatutBadge, getTypeCommandeLabel } from "@/lib/utils";
import { ClientModal } from "@/components/clients/ClientModal";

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

export default function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const clientId = resolvedParams.id;

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"mesures" | "commandes" | "factures">("mesures");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showMesureModal, setShowMesureModal] = useState(false);
  const [deleteMesureId, setDeleteMesureId] = useState<string | null>(null);

  const loadClient = useCallback(async () => {
    setLoading(true);
    const data = await getClient(clientId);
    setClient(data);
    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    loadClient();
  }, [loadClient]);

  const handleDeleteMesure = async () => {
    if (!deleteMesureId) return;
    await deleteMesure(deleteMesureId, clientId);
    setDeleteMesureId(null);
    loadClient();
  };

  if (loading) {
    return (
      <>
        <Topbar title="Fiche Client" />
        <main className="page-content">
          <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted-foreground)" }}>
            Chargement de la fiche client…
          </div>
        </main>
      </>
    );
  }

  if (!client) {
    return (
      <>
        <Topbar title="Client introuvable" />
        <main className="page-content">
          <div className="empty-state">
            <div className="empty-state-title">Client introuvable ou archivé</div>
            <div className="empty-state-desc">Ce client n'existe pas ou a fait l'objet d'une suppression logique.</div>
            <Link href="/clients" className="btn btn-primary" style={{ marginTop: 16 }}>
              Retour à la liste des clients
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Topbar
        title={`${client.nom} ${client.prenom || ""}`}
        subtitle={`Client ${client.type === "PARTICULIER" ? "Particulier" : "Professionnel"}`}
      />
      <main className="page-content">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between" style={{ marginBottom: 20 }}>
          <div className="flex items-center gap-2" style={{ fontSize: 13 }}>
            <Link href="/clients" className="text-muted hover:underline">
              Clients
            </Link>
            <span className="text-muted">/</span>
            <span style={{ fontWeight: 600 }}>
              {client.nom} {client.prenom || ""}
            </span>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-secondary btn-sm" onClick={() => setShowEditModal(true)}>
              <Icon path="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              Modifier les coordonnées
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setShowMesureModal(true)}>
              <Icon path="M12 5v14M5 12h14" />
              Nouvelle fiche de mesure
            </button>
          </div>
        </div>

        {/* Fiche d'identité & KPIs */}
        <div className="grid-3" style={{ marginBottom: 24, gap: 16 }}>
          {/* Carte Coordonnées */}
          <div className="card" style={{ padding: 20 }}>
            <div className="flex items-center justify-between" style={{ marginBottom: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 16 }}>Coordonnées</div>
              <Badge
                label={client.type === "PARTICULIER" ? "Particulier" : "Professionnel"}
                color={client.type === "PARTICULIER" ? "blue" : "brand"}
              />
            </div>
            <div className="flex flex-col gap-2" style={{ fontSize: 13 }}>
              <div>
                <span className="text-muted">Téléphone : </span>
                <span style={{ fontWeight: 500 }}>{client.telephone || "Non renseigné"}</span>
              </div>
              <div>
                <span className="text-muted">Email : </span>
                <span style={{ fontWeight: 500 }}>{client.email || "Non renseigné"}</span>
              </div>
              <div>
                <span className="text-muted">Adresse : </span>
                <span style={{ fontWeight: 500 }}>{client.adresse || "Non renseignée"}</span>
              </div>
              {client.type === "PROFESSIONNEL" && (
                <div>
                  <span className="text-muted">Matricule fiscal : </span>
                  <span style={{ fontWeight: 600, color: "var(--brand)" }}>
                    {client.matriculeFiscal || "Non renseigné"}
                  </span>
                </div>
              )}
              {client.notes && (
                <div style={{ marginTop: 6, padding: "8px 12px", background: "var(--muted)", borderRadius: 6, fontSize: 12 }}>
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>Notes client :</div>
                  {client.notes}
                </div>
              )}
            </div>
          </div>

          {/* KPI Solde & Situation Financière */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 14 }}>Situation Financière</div>
            <div style={{ marginBottom: 12 }}>
              <div className="text-muted" style={{ fontSize: 12 }}>
                Solde restant dû
              </div>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: client.soldeDuMillimes > 0 ? "#DC2626" : "#16A34A",
                }}
              >
                {formatMillimes(client.soldeDuMillimes)}
              </div>
              {client.soldeDuMillimes > 0 ? (
                <span className="badge badge-red" style={{ marginTop: 4, display: "inline-block" }}>
                  Paiement en attente
                </span>
              ) : (
                <span className="badge badge-green" style={{ marginTop: 4, display: "inline-block" }}>
                  À jour de paiement
                </span>
              )}
            </div>
            <div className="grid-2" style={{ borderTop: "1px solid var(--border)", paddingTop: 10, fontSize: 12 }}>
              <div>
                <div className="text-muted">Total facturé</div>
                <div style={{ fontWeight: 600 }}>{formatMillimes(client.totalFactureMillimes)}</div>
              </div>
              <div>
                <div className="text-muted">Total encaissé</div>
                <div style={{ fontWeight: 600 }}>{formatMillimes(client.totalPayeMillimes)}</div>
              </div>
            </div>
          </div>

          {/* KPI Commandes & Mesures */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 14 }}>Activité Couture</div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div style={{ background: "var(--muted)", padding: "12px", borderRadius: 8 }}>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  Fiches de mesures
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "var(--brand)" }}>
                  {client.mesures.length}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
                  {client.mesures.length > 0 ? `Dernière le ${formatDate(client.mesures[0].dateReleve)}` : "Aucune mesure"}
                </div>
              </div>
              <div style={{ background: "var(--muted)", padding: "12px", borderRadius: 8 }}>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  Commandes
                </div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>{client.commandes.length}</div>
                <div style={{ fontSize: 11, color: "var(--muted-foreground)" }}>Historique complet</div>
              </div>
            </div>
            <div style={{ marginTop: 14, fontSize: 12, color: "var(--muted-foreground)" }}>
              Client enregistré le {formatDate(client.createdAt)}
            </div>
          </div>
        </div>

        {/* Navigation par Onglets */}
        <div className="tabs" style={{ marginBottom: 20, borderBottom: "1px solid var(--border)" }}>
          <div className="flex gap-4">
            <button
              className={`tab-btn ${activeTab === "mesures" ? "active" : ""}`}
              onClick={() => setActiveTab("mesures")}
              style={{
                padding: "10px 16px",
                borderBottom: activeTab === "mesures" ? "2px solid var(--brand)" : "2px solid transparent",
                fontWeight: activeTab === "mesures" ? 600 : 500,
                color: activeTab === "mesures" ? "var(--brand)" : "var(--muted-foreground)",
                background: "none",
                cursor: "pointer",
              }}
            >
              Fiches de Mesures ({client.mesures.length})
            </button>
            <button
              className={`tab-btn ${activeTab === "commandes" ? "active" : ""}`}
              onClick={() => setActiveTab("commandes")}
              style={{
                padding: "10px 16px",
                borderBottom: activeTab === "commandes" ? "2px solid var(--brand)" : "2px solid transparent",
                fontWeight: activeTab === "commandes" ? 600 : 500,
                color: activeTab === "commandes" ? "var(--brand)" : "var(--muted-foreground)",
                background: "none",
                cursor: "pointer",
              }}
            >
              Commandes ({client.commandes.length})
            </button>
            <button
              className={`tab-btn ${activeTab === "factures" ? "active" : ""}`}
              onClick={() => setActiveTab("factures")}
              style={{
                padding: "10px 16px",
                borderBottom: activeTab === "factures" ? "2px solid var(--brand)" : "2px solid transparent",
                fontWeight: activeTab === "factures" ? 600 : 500,
                color: activeTab === "factures" ? "var(--brand)" : "var(--muted-foreground)",
                background: "none",
                cursor: "pointer",
              }}
            >
              Factures & Règlements ({client.factures.length})
            </button>
          </div>
        </div>

        {/* Onglet 1 : Fiches de mesures */}
        {activeTab === "mesures" && (
          <div>
            <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 600 }}>Historique morphologique</h2>
                <p className="text-muted" style={{ fontSize: 13 }}>
                  Toutes les mensurations prises au fil du temps (en centimètres)
                </p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setShowMesureModal(true)}>
                <Icon path="M12 5v14M5 12h14" /> Prendre de nouvelles mesures
              </button>
            </div>

            {client.mesures.length === 0 ? (
              <div className="empty-state" style={{ background: "var(--card)", padding: 40, borderRadius: 8 }}>
                <div className="empty-state-icon">
                  <Icon path="M3 3v18h18M7 16h4M7 11h7M7 6h10" size={24} />
                </div>
                <div className="empty-state-title">Aucune fiche de mesure enregistrée</div>
                <div className="empty-state-desc">
                  Prenez les mensurations du client pour confectionner des vêtements sur-mesure fidèles.
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 16 }}
                  onClick={() => setShowMesureModal(true)}
                >
                  Ajouter une première prise de mesure
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {client.mesures.map((m, index) => (
                  <div key={m.id} className="card" style={{ padding: 20 }}>
                    <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
                      <div className="flex items-center gap-3">
                        <span className="badge badge-brand" style={{ fontSize: 12 }}>
                          {index === 0 ? "Relevé le plus récent" : `Relevé #${client.mesures.length - index}`}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: 14 }}>
                          Prise de mesure du {formatDate(m.dateReleve)}
                        </span>
                      </div>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ color: "#DC2626" }}
                        onClick={() => setDeleteMesureId(m.id)}
                        title="Supprimer cette fiche"
                      >
                        <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </button>
                    </div>

                    <div
                      className="grid-4"
                      style={{
                        gap: 12,
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                      }}
                    >
                      <MesureValueBox label="Tour de poitrine" value={m.poitrine} />
                      <MesureValueBox label="Tour de taille" value={m.taille} />
                      <MesureValueBox label="Tour de hanches" value={m.hanches} />
                      <MesureValueBox label="Carrure épaules" value={m.epaule} />
                      <MesureValueBox label="Longueur manche" value={m.longManche} />
                      <MesureValueBox label="Longueur jambe" value={m.longJambe} />
                      <MesureValueBox label="Entrejambe" value={m.entrejambe} />
                      <MesureValueBox label="Tour de cou" value={m.cou} />
                      <MesureValueBox label="Tour de poignet" value={m.poignet} />
                    </div>

                    {m.notes && (
                      <div
                        style={{
                          marginTop: 14,
                          padding: "10px 14px",
                          background: "var(--muted)",
                          borderRadius: 6,
                          fontSize: 13,
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>Observations morphologiques : </span>
                        {m.notes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Onglet 2 : Commandes */}
        {activeTab === "commandes" && (
          <div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Type</th>
                    <th>Statut</th>
                    <th>Date création</th>
                    <th>Livraison prévue</th>
                    <th style={{ textAlign: "right" }}>Total TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {client.commandes.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: 30, color: "var(--muted-foreground)" }}>
                        Aucune commande passée par ce client pour l'instant.
                      </td>
                    </tr>
                  ) : (
                    client.commandes.map((cmd) => {
                      const badge = getStatutBadge(cmd.statut);
                      return (
                        <tr key={cmd.id}>
                          <td style={{ fontWeight: 600 }}>{cmd.numero}</td>
                          <td>{getTypeCommandeLabel(cmd.type)}</td>
                          <td>
                            <Badge label={badge.label} color={badge.color} />
                          </td>
                          <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
                            {formatDate(cmd.createdAt)}
                          </td>
                          <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
                            {formatDate(cmd.dateLivraisonPrev)}
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 600 }}>
                            {formatMillimes(cmd.totalTtcMillimes)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Onglet 3 : Factures */}
        {activeTab === "factures" && (
          <div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Émission</th>
                    <th>Statut</th>
                    <th style={{ textAlign: "right" }}>Total TTC</th>
                    <th style={{ textAlign: "right" }}>Total Encaissé</th>
                    <th style={{ textAlign: "right" }}>Reste à Payer</th>
                  </tr>
                </thead>
                <tbody>
                  {client.factures.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: 30, color: "var(--muted-foreground)" }}>
                        Aucune facture émise pour ce client.
                      </td>
                    </tr>
                  ) : (
                    client.factures.map((fact) => {
                      const badge = getStatutBadge(fact.statut);
                      const resteAPayer = fact.statut === "ANNULEE" ? 0 : Math.max(0, fact.netAPayerMillimes - fact.totalPayeMillimes);
                      return (
                        <tr key={fact.id}>
                          <td style={{ fontWeight: 600 }}>{fact.numero}</td>
                          <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
                            {formatDate(fact.dateEmission)}
                          </td>
                          <td>
                            <Badge label={badge.label} color={badge.color} />
                          </td>
                          <td style={{ textAlign: "right", fontWeight: 500 }}>
                            {formatMillimes(fact.totalTtcMillimes)}
                          </td>
                          <td style={{ textAlign: "right", color: "#16A34A" }}>
                            {formatMillimes(fact.totalPayeMillimes)}
                          </td>
                          <td
                            style={{
                              textAlign: "right",
                              fontWeight: 600,
                              color: resteAPayer > 0 ? "#DC2626" : "var(--muted-foreground)",
                            }}
                          >
                            {formatMillimes(resteAPayer)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Modal d'édition des coordonnées du client */}
        {showEditModal && (
          <ClientModal
            client={{
              id: client.id,
              type: client.type,
              nom: client.nom,
              prenom: client.prenom,
              telephone: client.telephone,
              email: client.email,
              adresse: client.adresse,
              matriculeFiscal: client.matriculeFiscal,
              notes: client.notes,
              createdAt: client.createdAt,
              _count: { commandes: client.commandes.length, factures: client.factures.length },
            }}
            onClose={() => setShowEditModal(false)}
            onSaved={() => {
              setShowEditModal(false);
              loadClient();
            }}
          />
        )}

        {/* Modal d'ajout d'une fiche de mesure */}
        {showMesureModal && (
          <MesureModal
            clientId={clientId}
            onClose={() => setShowMesureModal(false)}
            onSaved={() => {
              setShowMesureModal(false);
              loadClient();
            }}
          />
        )}

        {/* Modal confirmation suppression mesure */}
        {deleteMesureId && (
          <div className="modal-backdrop" onClick={() => setDeleteMesureId(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
              <div className="modal-header">
                <div className="modal-title">Supprimer la fiche de mesure</div>
              </div>
              <div className="modal-body">
                <p style={{ color: "var(--muted-foreground)" }}>
                  Êtes-vous sûr de vouloir supprimer cette prise de mesure ? Cette action est irréversible.
                </p>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setDeleteMesureId(null)}>
                  Annuler
                </button>
                <button className="btn btn-danger" onClick={handleDeleteMesure}>
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function MesureValueBox({ label, value }: { label: string; value: number | null }) {
  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: "10px 12px",
        background: value !== null ? "var(--background)" : "var(--muted)",
      }}
    >
      <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 600 }}>
        {value !== null ? `${value} cm` : <span style={{ color: "var(--muted-foreground)" }}>—</span>}
      </div>
    </div>
  );
}

function MesureModal({
  clientId,
  onClose,
  onSaved,
}: {
  clientId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [dateReleve, setDateReleve] = useState(() => new Date().toISOString().split("T")[0]);
  const [poitrine, setPoitrine] = useState("");
  const [taille, setTaille] = useState("");
  const [hanches, setHanches] = useState("");
  const [epaule, setEpaule] = useState("");
  const [longManche, setLongManche] = useState("");
  const [longJambe, setLongJambe] = useState("");
  const [entrejambe, setEntrejambe] = useState("");
  const [cou, setCou] = useState("");
  const [poignet, setPoignet] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const parseNum = (val: string) => (val.trim() === "" ? undefined : parseFloat(val));

    try {
      const res = await addMesure(clientId, {
        dateReleve: new Date(dateReleve),
        poitrine: parseNum(poitrine),
        taille: parseNum(taille),
        hanches: parseNum(hanches),
        epaule: parseNum(epaule),
        longManche: parseNum(longManche),
        longJambe: parseNum(longJambe),
        entrejambe: parseNum(entrejambe),
        cou: parseNum(cou),
        poignet: parseNum(poignet),
        notes: notes.trim() !== "" ? notes.trim() : undefined,
      });

      if (!res.success) {
        setError(res.error || "Erreur lors de l'enregistrement.");
        setSaving(false);
        return;
      }

      setSaving(false);
      onSaved();
    } catch (err: any) {
      setError(err?.message || "Erreur.");
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <div className="modal-title">Nouvelle fiche de mesure morphologique</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: "75vh", overflowY: "auto" }}>
            {error && (
              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 6,
                  backgroundColor: "rgba(220, 38, 38, 0.1)",
                  color: "#DC2626",
                  fontSize: 13,
                  marginBottom: 16,
                  border: "1px solid rgba(220, 38, 38, 0.2)",
                }}
              >
                {error}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Date du relevé *</label>
              <input
                type="date"
                className="form-input"
                required
                value={dateReleve}
                onChange={(e) => setDateReleve(e.target.value)}
                style={{ maxWidth: 220 }}
              />
            </div>

            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, color: "var(--brand)" }}>
              Mensurations principales (en centimètres)
            </div>
            <div className="grid-3" style={{ gap: 12, marginBottom: 16 }}>
              <div className="form-group">
                <label className="form-label">Tour de poitrine (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 96"
                  value={poitrine}
                  onChange={(e) => setPoitrine(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tour de taille (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 78"
                  value={taille}
                  onChange={(e) => setTaille(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tour de hanches (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 102"
                  value={hanches}
                  onChange={(e) => setHanches(e.target.value)}
                />
              </div>
            </div>

            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, color: "var(--brand)" }}>
              Membres & Carrure (en centimètres)
            </div>
            <div className="grid-3" style={{ gap: 12, marginBottom: 16 }}>
              <div className="form-group">
                <label className="form-label">Carrure épaules (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 44"
                  value={epaule}
                  onChange={(e) => setEpaule(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Longueur manche (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 63"
                  value={longManche}
                  onChange={(e) => setLongManche(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Longueur jambe (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 106"
                  value={longJambe}
                  onChange={(e) => setLongJambe(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-3" style={{ gap: 12, marginBottom: 16 }}>
              <div className="form-group">
                <label className="form-label">Entrejambe (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 82"
                  value={entrejambe}
                  onChange={(e) => setEntrejambe(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tour de cou (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 40"
                  value={cou}
                  onChange={(e) => setCou(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tour de poignet (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  className="form-input"
                  placeholder="ex: 18"
                  value={poignet}
                  onChange={(e) => setPoignet(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Notes et particularités morphologiques</label>
              <textarea
                className="form-textarea"
                rows={2}
                placeholder="Ex : épaule droite légèrement tombante, aisance voulue ample..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer la fiche de mesure"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
