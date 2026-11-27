import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getDashboardCommerce } from "@/actions/commerce/dashboard-commerce";

function formatTnd(millimes: number | undefined): string {
  if (millimes === undefined) return "—";
  return `${(millimes / 1000).toFixed(3)} TND`;
}

export default async function CommerceDashboardPage() {
  const res = await getDashboardCommerce();

  if (!res.success) {
    return (
      <>
        <Topbar title="Tableau Commerce" />
        <div className="page-content">
          <div className="card" style={{ color: "#B91C1C" }}>
            {res.error}
          </div>
        </div>
      </>
    );
  }

  const { data, canViewCosts } = res;

  return (
    <>
      <Topbar
        title="Tableau de Bord Commerce"
        subtitle="Ventes multicanales, suivi COD, retours et rentabilité"
      />
      <div className="page-content">
        <div
          className="flex items-center justify-between gap-3"
          style={{ marginBottom: "20px", flexWrap: "wrap" }}
        >
          <div className="flex items-center gap-2" style={{ flexWrap: "wrap" }}>
            <Link href="/commerce/ventes/nouvelle" className="btn btn-primary">
              + Nouvelle vente
            </Link>
            <Link href="/commerce/catalogue" className="btn btn-secondary">
              Catalogue & Stock
            </Link>
            <Link href="/commerce/retours/nouveau" className="btn btn-secondary">
              Déclarer un retour
            </Link>
          </div>
        </div>

        {/* KPIs */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <div className="kpi-card">
            <div className="kpi-label">CA du mois</div>
            <div className="kpi-value">{formatTnd(data.caMoisMillimes)}</div>
            <div style={{ fontSize: "12px", color: "#78716C", marginTop: "4px" }}>
              {data.nbVentesMois} vente(s) • {data.piecesVenduesMois} pièce(s)
            </div>
          </div>

          {canViewCosts && (
            <>
              <div className="kpi-card">
                <div className="kpi-label">Bénéfice Net du mois</div>
                <div
                  className="kpi-value"
                  style={{
                    color:
                      (data.beneficeNetMoisMillimes ?? 0) >= 0
                        ? "#15803D"
                        : "#B91C1C",
                  }}
                >
                  {formatTnd(data.beneficeNetMoisMillimes)}
                </div>
                <div style={{ fontSize: "12px", color: "#78716C", marginTop: "4px" }}>
                  Marge brute : {data.margeBrutePct}%
                </div>
              </div>

              <div className="kpi-card">
                <div className="kpi-label">Coût colis refusés (mois)</div>
                <div className="kpi-value" style={{ color: "#B91C1C" }}>
                  {formatTnd(data.coutColisRefusesMoisMillimes)}
                </div>
              </div>
            </>
          )}

          <div className="kpi-card">
            <div className="kpi-label">COD à récupérer</div>
            <div className="kpi-value" style={{ color: "#B45309" }}>
              {formatTnd(data.codAEncaisserMillimes)}
            </div>
            <div style={{ fontSize: "12px", color: "#78716C", marginTop: "4px" }}>
              {data.codEnAttenteCount} colis chez transporteur
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">Taux de retours (mois)</div>
            <div className="kpi-value">{data.tauxRetourPct}%</div>
            <div style={{ fontSize: "12px", color: "#78716C", marginTop: "4px" }}>
              {data.nbRetoursMois} retour(s)
            </div>
          </div>
        </div>

        {/* Répartition par canal */}
        <div className="card" style={{ marginBottom: "24px" }}>
          <div className="section-header">
            <h3 className="section-title">Performance par canal (mois en cours)</h3>
          </div>
          {data.repartitionCanaux.length === 0 ? (
            <p style={{ color: "#78716C", fontSize: "13px" }}>
              Aucune vente enregistrée ce mois-ci.
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Canal</th>
                    <th>Ventes</th>
                    <th>Chiffre d&apos;affaires</th>
                    {canViewCosts && <th>Bénéfice Net</th>}
                  </tr>
                </thead>
                <tbody>
                  {data.repartitionCanaux.map((c) => (
                    <tr key={c.canal}>
                      <td>
                        <span className="badge badge-brand">{c.canal}</span>
                      </td>
                      <td>{c.nbVentes}</td>
                      <td style={{ fontWeight: 600 }}>{formatTnd(c.caMillimes)}</td>
                      {canViewCosts && (
                        <td
                          style={{
                            fontWeight: 600,
                            color:
                              (c.beneficeMillimes ?? 0) >= 0
                                ? "#15803D"
                                : "#B91C1C",
                          }}
                        >
                          {formatTnd(c.beneficeMillimes)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="grid-2" style={{ gap: "20px", alignItems: "start" }}>
          {/* Alertes stock */}
          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Alertes stock produits finis</h3>
              <Link href="/commerce/catalogue" className="btn btn-ghost btn-sm">
                Voir tout →
              </Link>
            </div>
            {data.alertesStock.length === 0 ? (
              <p style={{ color: "#15803D", fontSize: "13px" }}>
                Aucune rupture ou alerte de stock.
              </p>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Modèle</th>
                      <th>Variante</th>
                      <th>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.alertesStock.map((v) => (
                      <tr key={v.id}>
                        <td>
                          <Link
                            href={`/commerce/catalogue/${v.produitFini.id}`}
                            style={{ fontWeight: 500, color: "#7C1D3F" }}
                          >
                            {v.produitFini.nom}
                          </Link>
                        </td>
                        <td>
                          {v.taille} • {v.couleur}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              v.stockDisponible === 0 ? "badge-red" : "badge-orange"
                            }`}
                          >
                            {v.stockDisponible} / {v.seuilAlerte}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Colis en cours */}
          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Colis à expédier / en transit</h3>
              <Link href="/commerce/ventes" className="btn btn-ghost btn-sm">
                Voir tout →
              </Link>
            </div>
            {data.colisEnCours.length === 0 ? (
              <p style={{ color: "#78716C", fontSize: "13px" }}>
                Aucun colis en attente.
              </p>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>N° Vente</th>
                      <th>Cliente</th>
                      <th>Transporteur</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.colisEnCours.map((v) => (
                      <tr key={v.id}>
                        <td>
                          <Link
                            href={`/commerce/ventes/${v.id}`}
                            style={{ fontFamily: "monospace", color: "#7C1D3F", fontWeight: 600 }}
                          >
                            {v.numero}
                          </Link>
                        </td>
                        <td>{v.client?.nom || v.nomContactDirect || "—"}</td>
                        <td>{v.transporteur || "—"}</td>
                        <td>
                          <span className="badge badge-blue">
                            {v.statutLivraison}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
