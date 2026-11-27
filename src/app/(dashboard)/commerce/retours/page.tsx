"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getRetours } from "@/actions/commerce/retours";

function formatTnd(millimes: number): string {
  return `${(millimes / 1000).toFixed(3)} TND`;
}

const TYPE_LABELS: Record<string, string> = {
  ECHANGE_TAILLE: "Échange de taille",
  COLIS_REFUSE_NPAI: "Colis refusé (NPAI)",
  RETOUCHE_COUTURE: "Retouche couture",
  REMBOURSEMENT_DEFAUT: "Défaut / Remboursement",
  CHANGEMENT_AVIS: "Changement d'avis",
};

export default function RetoursPage() {
  const [retours, setRetours] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeRetour, setTypeRetour] = useState("ALL");

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getRetours({ search, typeRetour });
    if (res.success) setRetours(res.data);
    setLoading(false);
  }, [search, typeRetour]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <>
      <Topbar
        title="Retours & Échanges"
        subtitle="Gestion des échanges de taille, colis refusés et retours clients"
      />
      <div className="page-content">
        <div className="card" style={{ marginBottom: "20px" }}>
          <div
            className="flex items-center justify-between gap-3"
            style={{ flexWrap: "wrap" }}
          >
            <div className="flex items-center gap-3" style={{ flexWrap: "wrap", flex: 1 }}>
              <input
                type="text"
                className="form-input"
                placeholder="Rechercher N° RET, N° VTE, cliente, motif..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ maxWidth: "300px" }}
              />
              <select
                className="form-select"
                value={typeRetour}
                onChange={(e) => setTypeRetour(e.target.value)}
                style={{ maxWidth: "220px" }}
              >
                <option value="ALL">Tous les types</option>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <Link href="/commerce/retours/nouveau" className="btn btn-primary">
              + Nouveau retour / échange
            </Link>
          </div>
        </div>

        <div className="card">
          {loading ? (
            <div style={{ padding: "32px", textAlign: "center", color: "#78716C" }}>
              Chargement...
            </div>
          ) : retours.length === 0 ? (
            <div className="empty-state">
              <p>Aucun retour enregistré.</p>
              <Link
                href="/commerce/retours/nouveau"
                className="btn btn-primary"
                style={{ marginTop: "12px" }}
              >
                Enregistrer un retour
              </Link>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>N° Retour</th>
                    <th>Date</th>
                    <th>Vente d&apos;origine</th>
                    <th>Type</th>
                    <th>Pièces retournées</th>
                    <th>Échange</th>
                    <th>Frais / Remb.</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {retours.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontFamily: "monospace", fontWeight: 600 }}>
                        {r.numero}
                      </td>
                      <td>{new Date(r.dateRetour).toLocaleDateString("fr-TN")}</td>
                      <td>
                        <Link
                          href={`/commerce/ventes/${r.venteId}`}
                          style={{ color: "#7C1D3F", fontWeight: 500 }}
                        >
                          {r.vente?.numero}
                        </Link>
                        <div style={{ fontSize: "11px", color: "#78716C" }}>
                          {r.vente?.client?.nom || r.vente?.nomContactDirect || "—"}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            r.typeRetour === "COLIS_REFUSE_NPAI"
                              ? "badge-red"
                              : r.typeRetour === "ECHANGE_TAILLE"
                              ? "badge-blue"
                              : "badge-orange"
                          }`}
                        >
                          {TYPE_LABELS[r.typeRetour] || r.typeRetour}
                        </span>
                      </td>
                      <td>
                        {r.lignes.map((l: any) => (
                          <div key={l.id} style={{ fontSize: "12px" }}>
                            {l.quantite}× {l.variante?.produitFini?.nom} ({l.variante?.taille})
                          </div>
                        ))}
                      </td>
                      <td>
                        {r.varianteEchange ? (
                          <span className="badge badge-green">
                            → {r.varianteEchange.taille} ({r.varianteEchange.sku})
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {r.fraisRetourPerdus > 0 && (
                          <div style={{ fontSize: "12px", color: "#B91C1C" }}>
                            Frais: {formatTnd(r.fraisRetourPerdus)}
                          </div>
                        )}
                        {r.montantRembourse > 0 && (
                          <div style={{ fontSize: "12px", color: "#B45309" }}>
                            Remb: {formatTnd(r.montantRembourse)}
                          </div>
                        )}
                        {r.fraisRetourPerdus === 0 && r.montantRembourse === 0 && "—"}
                      </td>
                      <td>
                        <Link
                          href={`/commerce/retours/${r.id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Détails
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
