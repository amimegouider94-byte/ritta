"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getBonCommande, updateStatutBC, createBonReception } from "@/actions/achats";
import { formatMillimes, formatDateShort, getStatutBadge } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d={path} />
    </svg>
  );
}

const STATUTS_BC = ["BROUILLON", "ENVOYE", "PARTIELLEMENT_RECU", "RECU", "ANNULE"];

export default function BonCommandeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bc, setBc] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    const data = await getBonCommande(id);
    setBc(data);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <>
        <Topbar title="Bon de commande" subtitle="Chargement..." />
        <main className="page-content">
          <div style={{ textAlign: "center", padding: 60, color: "var(--muted-foreground)" }}>
            Chargement du bon de commande…
          </div>
        </main>
      </>
    );
  }

  if (!bc) {
    return (
      <>
        <Topbar title="Bon de commande introuvable" />
        <main className="page-content">
          <div className="card" style={{ textAlign: "center", padding: 40 }}>
            <h2 style={{ marginBottom: 12, fontSize: 18 }}>Bon de commande introuvable</h2>
            <p style={{ color: "var(--muted-foreground)", marginBottom: 20 }}>
              Ce document n&#39;existe pas ou a été supprimé.
            </p>
            <Link href="/achats" className="btn btn-secondary">
              ← Retour à la liste des achats
            </Link>
          </div>
        </main>
      </>
    );
  }

  const badge = getStatutBadge(bc.statut);

  return (
    <>
      <Topbar
        title={`Bon de commande ${bc.numero}`}
        subtitle={`Fournisseur : ${bc.fournisseur.nom}`}
      />
      <main className="page-content">
        {/* Header Actions */}
        <div className="page-header" style={{ marginBottom: 24 }}>
          <div>
            <div className="flex items-center gap-3" style={{ marginBottom: 6 }}>
              <Link href="/achats" className="btn btn-ghost btn-sm" style={{ padding: "4px 8px" }}>
                ← Retour
              </Link>
              <h1 className="page-title" style={{ fontSize: 22, margin: 0 }}>
                {bc.numero}
              </h1>
              <span className={`badge badge-${badge.color}`}>{badge.label}</span>
            </div>
            <p className="page-subtitle">
              Commandé le {formatDateShort(bc.dateCommande)}
              {bc.dateLivrPrev ? ` • Livraison souhaitée le ${formatDateShort(bc.dateLivrPrev)}` : ""}
            </p>
          </div>

          <div className="flex gap-2 items-center">
            <a
              href={`/api/pdf/bon-commande/${bc.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              id="btn-download-bc-pdf"
            >
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Télécharger PDF
            </a>
            <select
              className="form-select"
              style={{ fontSize: 13, padding: "7px 12px", width: "auto" }}
              value={bc.statut}
              onChange={async (e) => {
                await updateStatutBC(bc.id, e.target.value);
                loadData();
              }}
            >
              {STATUTS_BC.map((st) => (
                <option key={st} value={st}>
                  {getStatutBadge(st).label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Détails Fournisseur & Informations */}
        <div className="grid-2" style={{ marginBottom: 24 }}>
          <div className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Informations Fournisseur
            </h3>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Nom : </strong>{bc.fournisseur.nom}</div>
              {bc.fournisseur.contact && (
                <div><strong>Contact : </strong>{bc.fournisseur.contact}</div>
              )}
              {bc.fournisseur.telephone && (
                <div><strong>Téléphone : </strong>{bc.fournisseur.telephone}</div>
              )}
              {bc.fournisseur.email && (
                <div><strong>Email : </strong>{bc.fournisseur.email}</div>
              )}
              {bc.fournisseur.adresse && (
                <div><strong>Adresse : </strong>{bc.fournisseur.adresse}</div>
              )}
              {bc.fournisseur.matriculeFiscal && (
                <div><strong>Matricule Fiscal : </strong>{bc.fournisseur.matriculeFiscal}</div>
              )}
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
              Conditions de Commande
            </h3>
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <div><strong>Date de commande : </strong>{formatDateShort(bc.dateCommande)}</div>
              <div>
                <strong>Livraison souhaitée : </strong>
                {formatDateShort(bc.dateLivrPrev)}
              </div>
              <div>
                <strong>Conditions de paiement : </strong>
                {bc.fournisseur.conditionsPaiement || "Non spécifié"}
              </div>
              <div>
                <strong>Total HT de la commande : </strong>
                <span style={{ fontWeight: 700, color: "var(--brand-primary)" }}>
                  {formatMillimes(bc.totalHtMillimes)}
                </span>
              </div>
              {bc.notes && (
                <div style={{ marginTop: 8, padding: 8, background: "var(--muted)", borderRadius: 6 }}>
                  <strong>Notes : </strong>{bc.notes}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tableau des Articles Commandés */}
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
            Articles commandés ({bc.lignes?.length || 0})
          </h3>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Désignation Article</th>
                  <th style={{ textAlign: "right" }}>Quantité</th>
                  <th style={{ textAlign: "right" }}>Quantité Reçue</th>
                  <th style={{ textAlign: "right" }}>Prix Unit. HT</th>
                  <th style={{ textAlign: "right" }}>Total HT</th>
                </tr>
              </thead>
              <tbody>
                {bc.lignes.map((l: any) => (
                  <tr key={l.id}>
                    <td>
                      <span style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12, color: "var(--brand-primary)" }}>
                        {l.article.code || l.article.reference}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {l.article.nom}
                      <span style={{ fontSize: 11, color: "var(--muted-foreground)", marginLeft: 6 }}>
                        ({l.article.unite})
                      </span>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {l.quantite} {l.article.unite}
                    </td>
                    <td style={{ textAlign: "right", color: l.quantiteRecue >= l.quantite ? "#16A34A" : "inherit" }}>
                      {l.quantiteRecue} {l.article.unite}
                    </td>
                    <td style={{ textAlign: "right" }}>{formatMillimes(l.prixUnitMillimes)}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{formatMillimes(l.totalMillimes)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} style={{ textAlign: "right", fontWeight: 700, padding: "10px 12px", fontSize: 14 }}>
                    Total Commande HT :
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700, fontSize: 14, color: "var(--brand-primary)" }}>
                    {formatMillimes(bc.totalHtMillimes)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Réceptions liées */}
        <div className="card">
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
            Bons de réception associés ({bc.receptions?.length || 0})
          </h3>
          {bc.receptions && bc.receptions.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>N° Réception</th>
                    <th>Date</th>
                    <th>Statut</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {bc.receptions.map((r: any) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12 }}>{r.numero}</td>
                      <td>{formatDateShort(r.dateReception)}</td>
                      <td><span className="badge badge-green">{r.statut}</span></td>
                      <td style={{ color: "var(--muted-foreground)" }}>{r.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: "var(--muted-foreground)", fontSize: 13 }}>
              Aucune réception enregistrée pour ce bon de commande.
            </p>
          )}
        </div>
      </main>
    </>
  );
}
