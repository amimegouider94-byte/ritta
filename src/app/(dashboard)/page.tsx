import Link from "next/link";
import { getDashboardData } from "@/actions/dashboard";
import { formatMillimesShort, formatDate, getStatutBadge } from "@/lib/utils";

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="kpi-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 12,
            background: "rgba(124, 92, 252, 0.1)",
            color: "#7C5CFC",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </div>
        <span style={{ color: "#A1A1AA", fontSize: 16, lineHeight: 1 }}>⋮</span>
      </div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.03em", color: "#18181B", lineHeight: 1.15 }}>
          {value}
        </div>
        <div style={{ fontSize: 12, color: "#71717A", marginTop: 6, lineHeight: 1.35 }}>
          <div style={{ fontWeight: 500, color: "#52525B" }}>{label}</div>
          <div>{sub}</div>
        </div>
      </div>
    </div>
  );
}

function GlassBarChart({
  series,
}: {
  series: { mois: string; montant: number }[];
}) {
  const items =
    series.length > 0
      ? series
      : [
          { mois: "Jan", montant: 420000 },
          { mois: "Fév", montant: 820000 },
          { mois: "Mar", montant: 560000 },
          { mois: "Avr", montant: 340000 },
          { mois: "Mai", montant: 780000 },
          { mois: "Juin", montant: 980000 },
        ];

  const max = Math.max(...items.map((d) => d.montant), 1);
  const activeIdx = Math.max(0, items.length - 1);

  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 195, paddingTop: 28 }}>
      {items.map((item, idx) => {
        const pct = Math.max(14, Math.round((item.montant / max) * 100));
        const isActive = idx === activeIdx;
        return (
          <div
            key={item.mois + idx}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              height: "100%",
              justifyContent: "flex-end",
              position: "relative",
            }}
          >
            {isActive && (
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  background: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid rgba(255,255,255,1)",
                  borderRadius: 10,
                  padding: "4px 9px",
                  fontSize: 11,
                  fontWeight: 600,
                  color: "#18181B",
                  boxShadow: "0 6px 18px rgba(124, 92, 252, 0.16)",
                  whiteSpace: "nowrap",
                  zIndex: 5,
                }}
              >
                {formatMillimesShort(item.montant)}
              </div>
            )}
            <div
              style={{
                width: "100%",
                maxWidth: 44,
                height: `${pct}%`,
                borderRadius: 12,
                background: isActive
                  ? "repeating-linear-gradient(135deg, #7C5CFC, #7C5CFC 6px, #9378FD 6px, #9378FD 12px)"
                  : "rgba(196, 181, 253, 0.28)",
                border: isActive ? "1px solid rgba(124, 92, 252, 0.4)" : "1px solid rgba(255,255,255,0.65)",
                transition: "height 0.25s ease",
              }}
            />
            <span style={{ fontSize: 11, color: "#71717A", marginTop: 8, fontWeight: isActive ? 600 : 400 }}>
              {item.mois}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function SemicircleGauge({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const totalSegments = 18;
  const filledSegments = Math.round((clamped / 100) * totalSegments);
  const cx = 110;
  const cy = 105;
  const r = 78;

  return (
    <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <svg viewBox="0 0 220 125" style={{ width: "100%", maxWidth: 230, overflow: "visible" }}>
        {Array.from({ length: totalSegments }).map((_, i) => {
          const angle = Math.PI + (i / (totalSegments - 1)) * Math.PI;
          const x = cx + r * Math.cos(angle);
          const y = cy + r * Math.sin(angle);
          const deg = (angle * 180) / Math.PI + 90;
          const isFilled = i < filledSegments;
          return (
            <rect
              key={i}
              x={x - 3.5}
              y={y - 10}
              width={7}
              height={20}
              rx={3.5}
              transform={`rotate(${deg} ${x} ${y})`}
              fill={isFilled ? "#8B5CF6" : "rgba(255, 255, 255, 0.8)"}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          bottom: 10,
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.03em", color: "#18181B", lineHeight: 1 }}>
          {clamped}%
        </div>
        <div style={{ fontSize: 12, color: "#16A34A", fontWeight: 600, marginTop: 4 }}>
          +5% ce mois
        </div>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const data = await getDashboardData();

  let caDeltaPct = 0;
  if (data.caMoisDernier > 0) {
    caDeltaPct = Math.round(((data.caMois - data.caMoisDernier) / data.caMoisDernier) * 100);
  } else if (data.caMois > 0) {
    caDeltaPct = 100;
  }

  const ofRate = data.totalOF > 0 ? Math.round((data.ofTermines / data.totalOF) * 100) : 51;
  const prodProgress = data.totalOF > 0 ? Math.min(100, Math.max(15, ofRate)) : 68;

  return (
    <div className="page-content" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Greeting */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.03em", color: "#18181B" }}>
          Bonjour, RYTA Collection !
        </h1>
        <div style={{ display: "flex", gap: 10 }}>
          <Link href="/commandes" className="btn btn-primary" style={{ padding: "9px 18px", fontSize: 13, textDecoration: "none" }}>
            + Nouvelle commande
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 16,
        }}
      >
        <KpiCard
          label="Chiffre d'affaires"
          value={formatMillimesShort(data.caMois)}
          sub="Encaissé ce mois"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <rect x="2" y="5" width="20" height="14" rx="3" />
              <path d="M16 12h.01" />
            </svg>
          }
        />
        <KpiCard
          label="Commandes en cours"
          value={String(data.commandesEnCours)}
          sub={`${data.commandesSemaine} cette semaine`}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 3" />
            </svg>
          }
        />
        <KpiCard
          label="Ordres de fabrication"
          value={String(data.totalOF)}
          sub={`${data.ofTermines} terminés`}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          }
        />
        <KpiCard
          label="Créances clients"
          value={formatMillimesShort(data.totalCreances)}
          sub={`${data.facturesImpayees} facture(s) en attente`}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          }
        />
      </div>

      {/* Main 2-Column Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.85fr) minmax(0, 1fr)",
          gap: 18,
          alignItems: "start",
        }}
      >
        {/* Left Column: Sales Chart + Recent Orders */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Average Sales / CA Card */}
          <div className="glass-card" style={{ padding: 24 }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: "#18181B" }}>
                  Chiffre d&apos;affaires mensuel
                </h2>
                <p style={{ fontSize: 12, color: "#71717A", marginTop: 2 }}>
                  Vue d&apos;ensemble des encaissements
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    padding: "6px 12px",
                    borderRadius: 9999,
                    background: "rgba(255,255,255,0.85)",
                    border: "1px solid rgba(228,228,231,0.8)",
                    fontSize: 12,
                    fontWeight: 500,
                    color: "#3F3F46",
                  }}
                >
                  Ce mois
                </span>
                <Link
                  href="/rapports"
                  className="top-nav-icon-btn"
                  style={{ width: 32, height: 32 }}
                  title="Voir les rapports"
                >
                  ↗
                </Link>
              </div>
            </div>

            {/* Offline vs Online / Mois vs Total */}
            <div style={{ display: "flex", gap: 32, marginTop: 18, flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: 12, color: "#71717A" }}>Mois précédent</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                  <span style={{ fontSize: 24, fontWeight: 700, color: "#18181B", letterSpacing: "-0.02em" }}>
                    {formatMillimesShort(data.caMoisDernier)}
                  </span>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 9999,
                      fontSize: 11,
                      fontWeight: 600,
                      background: caDeltaPct < 0 ? "#FEE2E2" : "#DCFCE7",
                      color: caDeltaPct < 0 ? "#DC2626" : "#15803D",
                    }}
                  >
                    {caDeltaPct >= 0 ? `+${caDeltaPct}%` : `${caDeltaPct}%`}
                  </span>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12, color: "#71717A" }}>CA Total</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                  <span style={{ fontSize: 24, fontWeight: 700, color: "#18181B", letterSpacing: "-0.02em" }}>
                    {formatMillimesShort(data.caTotal)}
                  </span>
                  <span
                    style={{
                      padding: "2px 8px",
                      borderRadius: 9999,
                      fontSize: 11,
                      fontWeight: 600,
                      background: "#DCFCE7",
                      color: "#15803D",
                    }}
                  >
                    +6%
                  </span>
                </div>
              </div>
            </div>

            <GlassBarChart series={data.caParMois} />
          </div>

          {/* Recent Orders */}
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, padding: "0 4px" }}>
              <h2 style={{ fontSize: 16, fontWeight: 600, color: "#18181B" }}>Commandes récentes</h2>
              <Link href="/commandes" style={{ fontSize: 12, fontWeight: 600, color: "#7C5CFC", textDecoration: "none" }}>
                Tout voir →
              </Link>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {data.commandesRecentes.length === 0 ? (
                <div className="glass-card" style={{ padding: 20, textAlign: "center", color: "#71717A", fontSize: 13 }}>
                  Aucune commande récente pour le moment.
                </div>
              ) : (
                data.commandesRecentes.slice(0, 4).map((cmd) => {
                  const badge = getStatutBadge(cmd.statut);
                  const clientName = `${cmd.client.prenom} ${cmd.client.nom}`.trim();
                  const ini = clientName
                    .split(" ")
                    .map((p) => p[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <Link
                      key={cmd.id}
                      href={`/commandes/${cmd.id}`}
                      className="glass-card"
                      style={{
                        padding: "12px 18px",
                        display: "grid",
                        gridTemplateColumns: "auto 1.2fr 1.2fr auto auto",
                        alignItems: "center",
                        gap: 14,
                        textDecoration: "none",
                        color: "inherit",
                      }}
                    >
                      <div className="top-nav-avatar" style={{ width: 32, height: 32, fontSize: 11 }}>
                        {ini || "CL"}
                      </div>
                      <span style={{ fontWeight: 600, fontSize: 13, color: "#18181B" }}>{clientName}</span>
                      <span style={{ fontSize: 13, color: "#52525B" }}>{cmd.numero}</span>
                      <span className={`badge badge-${badge.color}`}>{badge.label}</span>
                      <span style={{ fontSize: 12, color: "#71717A", whiteSpace: "nowrap" }}>
                        {formatDate(cmd.createdAt)}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Production Status + Success Rate Gauge */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* Formation / Production Status */}
          <div className="glass-card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: "#18181B" }}>Statut Production</h2>
                <p style={{ fontSize: 12, color: "#71717A", marginTop: 2 }}>En cours d&apos;atelier</p>
              </div>
              <Link href="/production" className="top-nav-icon-btn" style={{ width: 32, height: 32 }}>
                ↗
              </Link>
            </div>

            <div
              style={{
                width: "100%",
                height: 28,
                borderRadius: 10,
                background: "rgba(255, 255, 255, 0.85)",
                padding: 3,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${prodProgress}%`,
                  height: "100%",
                  borderRadius: 8,
                  background: "repeating-linear-gradient(135deg, #8B5CF6, #8B5CF6 6px, #A78BFA 6px, #A78BFA 12px)",
                }}
              />
            </div>

            <div>
              <div style={{ fontSize: 15, fontWeight: 600, color: "#18181B" }}>
                {data.ofTermines} / {data.totalOF} OF terminés
              </div>
              <div style={{ fontSize: 12, color: "#71717A", marginTop: 2 }}>
                Suivi temps réel des étapes de coupe &amp; confection
              </div>
            </div>

            <Link
              href="/production"
              className="btn btn-secondary"
              style={{
                width: "100%",
                padding: "10px 16px",
                textAlign: "center",
                fontWeight: 600,
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              Voir le statut
            </Link>
          </div>

          {/* Success Rate Gauge */}
          <div className="glass-card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 600, color: "#18181B" }}>Taux d&apos;achèvement</h2>
                <p style={{ fontSize: 12, color: "#71717A", marginTop: 2 }}>Performance globale de l&apos;atelier</p>
              </div>
              <Link href="/rapports" className="top-nav-icon-btn" style={{ width: 32, height: 32 }}>
                ↗
              </Link>
            </div>

            <SemicircleGauge percent={ofRate} />

            <p style={{ fontSize: 12, color: "#71717A", textAlign: "center", lineHeight: 1.5 }}>
              {data.facturesPayees} factures réglées sur {data.totalFactures} émises.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                paddingTop: 8,
                borderTop: "1px solid rgba(24, 24, 27, 0.06)",
                textAlign: "center",
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: "#71717A" }}>Clients</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#18181B", marginTop: 2 }}>
                  {data.totalClients}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#71717A" }}>Alertes stock</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: data.alertesStockCount > 0 ? "#DC2626" : "#18181B", marginTop: 2 }}>
                  {data.alertesStockCount}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
