"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getVentes } from "@/actions/commerce/ventes";

function formatTnd(millimes: number | undefined): string {
  if (millimes === undefined) return "—";
  return `${(millimes / 1000).toFixed(3)} TND`;
}

const CANAL_LABELS: Record<string, string> = {
  BOUTIQUE_ATELIER: "Boutique",
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  SITE_WEB: "Site Web",
  WHATSAPP: "WhatsApp",
  DEPOT_VENTE: "Dépôt-vente",
  AUTRE: "Autre",
};

const LIVRAISON_BADGE: Record<string, { label: string; cls: string }> = {
  NON_LIVRABLE: { label: "Comptoir", cls: "badge-gray" },
  A_EXPEDIER: { label: "À expédier", cls: "badge-orange" },
  EXPEDIE: { label: "Expédié", cls: "badge-blue" },
  EN_COURS: { label: "En cours", cls: "badge-blue" },
  LIVRE: { label: "Livré", cls: "badge-green" },
  RETOURNE_REFUSE: { label: "Refusé / Retour", cls: "badge-red" },
};

const COD_BADGE: Record<string, { label: string; cls: string }> = {
  NON_APPLICABLE: { label: "Payé / Direct", cls: "badge-gray" },
  A_ENCAISSER_TRANSPORTEUR: { label: "COD à encaisser", cls: "badge-orange" },
  REVERSE_ENCAISSE: { label: "COD reversé", cls: "badge-green" },
  PERDU_COLIS_REFUSE: { label: "COD perdu", cls: "badge-red" },
};

export default function VentesPage() {
  const [ventes, setVentes] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [canViewCosts, setCanViewCosts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [canal, setCanal] = useState("ALL");
  const [statutCod, setStatutCod] = useState("ALL");
  const [page, setPage] = useState(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getVentes({ search, canal, statutCod, page, pageSize: 20 });
    if (res.success) {
      setVentes(res.data);
      setTotal(res.total);
      setCanViewCosts(res.canViewCosts);
    }
    setLoading(false);
  }, [search, canal, statutCod, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <>
      <Topbar
        title="Ventes & Suivi Colis"
        subtitle={`${total} vente(s) enregistrée(s)`}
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
                placeholder="Rechercher N° VTE, cliente, @social, tél, suivi..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                style={{ maxWidth: "320px" }}
              />
              <select
                className="form-select"
                value={canal}
                onChange={(e) => {
                  setCanal(e.target.value);
                  setPage(1);
                }}
                style={{ maxWidth: "180px" }}
              >
                <option value="ALL">Tous les canaux</option>
                {Object.entries(CANAL_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                className="form-select"
                value={statutCod}
                onChange={(e) => {
                  setStatutCod(e.target.value);
                  setPage(1);
                }}
                style={{ maxWidth: "200px" }}
              >
                <option value="ALL">Tous statuts COD</option>
                <option value="A_ENCAISSER_TRANSPORTEUR">COD à encaisser</option>
                <option value="REVERSE_ENCAISSE">COD reversé</option>
                <option value="PERDU_COLIS_REFUSE">COD perdu (refusé)</option>
                <option value="NON_APPLICABLE">Payé / Direct</option>
              </select>
            </div>
            <Link href="/commerce/ventes/nouvelle" className="btn btn-primary">
              + Nouvelle vente
            </Link>
          </div>
        </div>

        <div className="card">
          {loading ? (
            <div style={{ padding: "32px", textAlign: "center", color: "#78716C" }}>
              Chargement des ventes...
            </div>
          ) : ventes.length === 0 ? (
            <div className="empty-state">
              <p>Aucune vente trouvée.</p>
              <Link
                href="/commerce/ventes/nouvelle"
                className="btn btn-primary"
                style={{ marginTop: "12px" }}
              >
                Saisir une vente
              </Link>
            </div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>N° Vente</th>
                    <th>Date</th>
                    <th>Canal</th>
                    <th>Cliente / Contact</th>
                    <th>Total Client</th>
                    {canViewCosts && <th>Bénéfice Net</th>}
                    <th>Livraison</th>
                    <th>COD</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {ventes.map((v) => {
                    const liv = LIVRAISON_BADGE[v.statutLivraison] || {
                      label: v.statutLivraison,
                      cls: "badge-gray",
                    };
                    const cod = COD_BADGE[v.statutCod] || {
                      label: v.statutCod,
                      cls: "badge-gray",
                    };
                    return (
                      <tr key={v.id}>
                        <td style={{ fontFamily: "monospace", fontWeight: 600 }}>
                          {v.numero}
                        </td>
                        <td>{new Date(v.dateVente).toLocaleDateString("fr-TN")}</td>
                        <td>
                          <span className="badge badge-brand">
                            {CANAL_LABELS[v.canal] || v.canal}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500 }}>
                            {v.client?.nom || v.nomContactDirect || "Client comptoir"}
                          </div>
                          {(v.handleSocial || v.telephoneContact || v.villeLivraison) && (
                            <div style={{ fontSize: "12px", color: "#78716C" }}>
                              {[v.handleSocial, v.telephoneContact, v.villeLivraison]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          )}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {formatTnd(v.montantTotalClient)}
                        </td>
                        {canViewCosts && (
                          <td
                            style={{
                              fontWeight: 600,
                              color:
                                (v.beneficeNetReel ?? 0) >= 0 ? "#15803D" : "#B91C1C",
                            }}
                          >
                            {formatTnd(v.beneficeNetReel)}
                          </td>
                        )}
                        <td>
                          <span className={`badge ${liv.cls}`}>{liv.label}</span>
                          {v.transporteur && (
                            <div style={{ fontSize: "11px", color: "#78716C" }}>
                              {v.transporteur}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${cod.cls}`}>{cod.label}</span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/commerce/ventes/${v.id}`}
                              className="btn btn-secondary btn-sm"
                            >
                              Gérer
                            </Link>
                            {v.statutLivraison !== "NON_LIVRABLE" && (
                              <a
                                href={`/api/pdf/bon-livraison/${v.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-ghost btn-sm"
                              >
                                BL PDF
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {total > 20 && (
            <div
              className="flex items-center justify-between"
              style={{ marginTop: "16px", paddingTop: "12px", borderTop: "1px solid var(--border)" }}
            >
              <span style={{ fontSize: "13px", color: "#78716C" }}>
                Page {page} sur {Math.ceil(total / 20)}
              </span>
              <div className="flex gap-2">
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Précédent
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  disabled={page >= Math.ceil(total / 20)}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
