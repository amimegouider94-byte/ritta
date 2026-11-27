"use client";
import { useState, useEffect } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getDashboardData } from "@/actions/dashboard";
import { formatMillimes } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}

export default function RapportsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Period selector state for the sales export
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const [ventesFrom, setVentesFrom] = useState(fmt(firstOfMonth));
  const [ventesTo, setVentesTo] = useState(fmt(today));

  const ventesUrl = `/api/export/excel?type=ventes${ventesFrom ? `&from=${ventesFrom}` : ""}${ventesTo ? `&to=${ventesTo}` : ""}`;

  useEffect(() => {
    getDashboardData().then(d => { setData(d); setLoading(false); });
  }, []);

  if (loading) return (
    <>
      <Topbar title="Rapports" />
      <main className="page-content" style={{display:"flex",alignItems:"center",justifyContent:"center",minHeight:300}}>
        <div style={{color:"var(--muted-foreground)"}}>Chargement des données…</div>
      </main>
    </>
  );

  const d = data || {};

  return (
    <>
      <Topbar title="Rapports" subtitle="Vue d'ensemble" />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Rapports & Statistiques</h1>
            <p className="page-subtitle">Synthèse de l'activité de l'atelier</p>
          </div>
        </div>

        {/* Financial KPIs */}
        <div style={{marginBottom:8,fontWeight:600,fontSize:15}}>Chiffre d'affaires</div>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon brand"><Icon path="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" size={20}/></div>
            <div><div className="kpi-label">CA Total (factures)</div><div className="kpi-value">{formatMillimes(d.caTotal || 0)}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Icon path="M22 11.08V12a10 10 0 1 1-5.93-9.14" size={20}/></div>
            <div><div className="kpi-label">Total encaissé</div><div className="kpi-value">{formatMillimes(d.totalPaye || 0)}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon orange"><Icon path="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" size={20}/></div>
            <div><div className="kpi-label">Reste à encaisser</div><div className="kpi-value">{formatMillimes((d.caTotal||0) - (d.totalPaye||0))}</div></div>
          </div>
        </div>

        {/* Activity KPIs */}
        <div style={{marginBottom:8,marginTop:24,fontWeight:600,fontSize:15}}>Activité</div>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon blue"><Icon path="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" size={20}/></div>
            <div><div className="kpi-label">Clients</div><div className="kpi-value">{d.totalClients || 0}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon brand"><Icon path="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" size={20}/></div>
            <div><div className="kpi-label">Commandes</div><div className="kpi-value">{d.totalCommandes || 0}</div><div className="kpi-sub">{d.cmdEnProduction || 0} en production</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon blue"><Icon path="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" size={20}/></div>
            <div><div className="kpi-label">Ordres de fab.</div><div className="kpi-value">{d.totalOF || 0}</div><div className="kpi-sub">{d.ofTermines || 0} terminés</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Icon path="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" size={20}/></div>
            <div><div className="kpi-label">Factures</div><div className="kpi-value">{d.totalFactures || 0}</div><div className="kpi-sub">{d.facturesPayees || 0} payées</div></div>
          </div>
        </div>

        {/* Stock */}
        <div style={{marginBottom:8,marginTop:24,fontWeight:600,fontSize:15}}>Stock</div>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon blue"><Icon path="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" size={20}/></div>
            <div><div className="kpi-label">Articles en stock</div><div className="kpi-value">{d.totalArticles || 0}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon red"><Icon path="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" size={20}/></div>
            <div><div className="kpi-label">Alertes stock bas</div><div className="kpi-value">{d.alertesStock || 0}</div></div>
          </div>
        </div>

        {/* Note & Exports */}
        <div className="card" style={{marginTop:24,padding:32}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
            <Icon path="M18 20V10 M12 20V4 M6 20v-6" size={28} />
            <div>
              <div style={{fontWeight:600,fontSize:16}}>Rapports & Exports Comptables</div>
              <p style={{margin:0,fontSize:13,color:"var(--muted-foreground)"}}>Téléchargez vos états financiers au format Excel (TND, 3 décimales).</p>
            </div>
          </div>

          {/* Journal des ventes with period selector */}
          <div className="card" style={{marginBottom:16,padding:16,background:"var(--muted)"}}>
            <div style={{fontWeight:600,fontSize:14,marginBottom:10}}>Journal des ventes</div>
            <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:12}}>
              <label style={{fontSize:13,display:"flex",flexDirection:"column",gap:4}}>
                Du
                <input
                  type="date"
                  value={ventesFrom}
                  onChange={e => setVentesFrom(e.target.value)}
                  style={{padding:"4px 8px",borderRadius:6,border:"1px solid var(--border)",fontSize:13}}
                />
              </label>
              <label style={{fontSize:13,display:"flex",flexDirection:"column",gap:4}}>
                Au
                <input
                  type="date"
                  value={ventesTo}
                  onChange={e => setVentesTo(e.target.value)}
                  style={{padding:"4px 8px",borderRadius:6,border:"1px solid var(--border)",fontSize:13}}
                />
              </label>
            </div>
            <a href={ventesUrl} className="btn btn-secondary" id="btn-export-rapport-ventes">
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Exporter Journal des ventes (Excel)
            </a>
          </div>

          {/* Other exports */}
          <div className="flex gap-3 flex-wrap">
            <a href="/api/export/excel?type=stock" className="btn btn-secondary" id="btn-export-rapport-stock">
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Stock valorisé (Excel)
            </a>
            <a href="/api/export/excel?type=creances" className="btn btn-secondary" id="btn-export-rapport-creances">
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Créances clients (Excel)
            </a>
          </div>
        </div>
      </main>
    </>
  );
}
