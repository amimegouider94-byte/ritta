"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getFactures, createFacture, addPaiement, deleteFacture } from "@/actions/facturation";
import { getClients } from "@/actions/clients";
import { getStatutBadge, formatMillimes, formatDateShort } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const STATUTS = ["TOUS","BROUILLON","ENVOYEE","PARTIELLEMENT_PAYEE","PAYEE","EN_RETARD","ANNULEE"];

export default function FacturationPage() {
  const [factures, setFactures] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState("TOUS");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showPay, setShowPay] = useState<string|null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getFactures({ search, statut: statutFilter, page, pageSize: 20 });
    setFactures(r.factures); setTotal(r.total); setLoading(false);
  }, [search, statutFilter, page]);

  useEffect(() => { load(); }, [load]);

  const totalHt = factures.reduce((s,f) => s + f.totalHtMillimes, 0);
  const totalPaye = factures.reduce((s,f) => s + f.totalPayeMillimes, 0);

  return (
    <>
      <Topbar title="Facturation" subtitle={`${total} facture${total>1?"s":""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Facturation client</h1>
            <p className="page-subtitle">Factures, paiements et encaissements</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <a
              href="/api/export/excel?type=ventes"
              className="btn btn-secondary"
              id="btn-export-ventes"
              title="Exporter le journal des ventes en Excel"
            >
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Journal des ventes (Excel)
            </a>
            <a
              href="/api/export/excel?type=creances"
              className="btn btn-secondary"
              id="btn-export-creances"
              title="Exporter les créances clients non soldées en Excel"
            >
              <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
              Créances clients (Excel)
            </a>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Icon path="M12 5v14M5 12h14" /> Nouvelle facture
            </button>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon brand"><Icon path="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" size={20}/></div>
            <div><div className="kpi-label">Total HT</div><div className="kpi-value">{formatMillimes(totalHt)}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Icon path="M22 11.08V12a10 10 0 1 1-5.93-9.14" size={20}/></div>
            <div><div className="kpi-label">Encaissé</div><div className="kpi-value">{formatMillimes(totalPaye)}</div></div>
          </div>
        </div>

        <div className="flex items-center gap-3" style={{marginBottom:20}}>
          <input className="form-input" placeholder="Rechercher…" style={{maxWidth:280}} value={search} onChange={e=>{setSearch(e.target.value); setPage(1);}} />
          <select className="form-select" style={{maxWidth:200}} value={statutFilter} onChange={e=>{setStatutFilter(e.target.value); setPage(1);}}>
            {STATUTS.map(s=><option key={s} value={s}>{s==="TOUS"?"Tous":getStatutBadge(s).label}</option>)}
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead><tr><th>N°</th><th>Client</th><th>Date</th><th>Total TTC</th><th>Payé</th><th>Statut</th><th style={{width:100}}>Actions</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={7} style={{textAlign:"center",padding:40,color:"var(--muted-foreground)"}}>Chargement…</td></tr>
              : factures.length===0 ? <tr><td colSpan={7}><div className="empty-state"><div className="empty-state-icon"><Icon path="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" size={24}/></div><div className="empty-state-title">Aucune facture</div></div></td></tr>
              : factures.map((f:any) => {
                const s = getStatutBadge(f.statut);
                return (
                  <tr key={f.id}>
                    <td>
                      <Link
                        href={`/facturation/${f.id}`}
                        style={{ fontWeight: 600, fontFamily: "monospace", fontSize: 12, color: "var(--brand-primary)", textDecoration: "underline" }}
                      >
                        {f.numero}
                      </Link>
                    </td>
                    <td style={{fontWeight:500}}>{f.client.nom} {f.client.prenom||""}</td>
                    <td style={{fontSize:12,color:"var(--muted-foreground)"}}>{formatDateShort(f.dateEmission)}</td>
                    <td style={{fontWeight:600}}>{formatMillimes(f.totalTtcMillimes)}</td>
                    <td style={{color:f.totalPayeMillimes>0?"#16A34A":"var(--muted-foreground)"}}>{formatMillimes(f.totalPayeMillimes)}</td>
                    <td><Badge label={s.label} color={s.color}/></td>
                    <td><div className="flex gap-2">
                      <a
                        href={`/api/pdf/facture/${f.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        title="Télécharger PDF"
                      >
                        <Icon path="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3" />
                      </a>
                      <button className="btn btn-secondary btn-sm" onClick={()=>setShowPay(f.id)} title="Paiement"><Icon path="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></button>
                      <button className="btn btn-ghost btn-sm" style={{color:"#DC2626"}} onClick={async()=>{await deleteFacture(f.id);load();}} title="Supprimer"><Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > 20 && (
          <div className="flex items-center justify-between" style={{ marginTop: 16 }}>
            <span className="text-sm text-muted">
              Page {page} / {Math.ceil(total / 20)}
            </span>
            <div className="flex gap-2">
              <button
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ← Précédent
              </button>
              <button
                className="btn btn-secondary btn-sm"
                disabled={page >= Math.ceil(total / 20)}
                onClick={() => setPage(page + 1)}
              >
                Suivant →
              </button>
            </div>
          </div>
        )}
        {showModal && <FactureModal onClose={()=>setShowModal(false)} onSaved={()=>{setShowModal(false);load();}} />}
        {showPay && <PayModal factureId={showPay} onClose={()=>setShowPay(null)} onSaved={()=>{setShowPay(null);load();}} />}
      </main>
    </>
  );
}

function FactureModal({onClose,onSaved}:{onClose:()=>void;onSaved:()=>void}) {
  const [clients, setClients] = useState<any[]>([]);
  const [form, setForm] = useState({clientId:"",type:"FACTURE",dateEcheance:"",notes:""});
  const [lignes, setLignes] = useState([{designation:"",quantite:1,prixUnitHtMillimes:0,tvaPct:19}]);
  const [saving, setSaving] = useState(false);
  useEffect(()=>{getClients({pageSize:200}).then(r=>setClients(r.clients));},[]);
  const addL=()=>setLignes([...lignes,{designation:"",quantite:1,prixUnitHtMillimes:0,tvaPct:19}]);
  const rmL=(i:number)=>setLignes(lignes.filter((_,x)=>x!==i));
  const upL=(i:number,f:string,v:any)=>{const u=[...lignes];(u[i] as any)[f]=v;setLignes(u);};
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);await createFacture({...form,lignes:lignes.filter(l=>l.designation)});setSaving(false);onSaved();};
  return (
    <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:600}}>
      <div className="modal-header"><div className="modal-title">Nouveau document financier</div><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
      <form onSubmit={submit}><div className="modal-body">
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Type de document *</label>
            <select className="form-select" value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>
              <option value="FACTURE">Facture (FA-)</option>
              <option value="DEVIS">Devis (DV-)</option>
              <option value="AVOIR">Avoir (AV-)</option>
            </select></div>
          <div className="form-group"><label className="form-label">Client *</label>
            <select className="form-select" required value={form.clientId} onChange={e=>setForm({...form,clientId:e.target.value})}>
              <option value="">Choisir…</option>{clients.map((c:any)=><option key={c.id} value={c.id}>{c.nom} {c.prenom||""}</option>)}
            </select></div>
        </div>
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Échéance</label><input className="form-input" type="date" value={form.dateEcheance} onChange={e=>setForm({...form,dateEcheance:e.target.value})}/></div>
          <div className="form-group"><label className="form-label">Notes</label><input className="form-input" placeholder="Notes ou conditions…" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></div>
        </div>
        <div style={{marginTop:12,marginBottom:8,fontWeight:600,fontSize:14}}>Lignes</div>
        {lignes.map((l,i)=>(
          <div key={i} className="flex items-center gap-2" style={{marginBottom:8}}>
            <input className="form-input" style={{flex:3}} placeholder="Désignation" value={l.designation} onChange={e=>upL(i,"designation",e.target.value)}/>
            <input className="form-input" style={{flex:1}} type="number" placeholder="Qté" value={l.quantite||""} onChange={e=>upL(i,"quantite",Number(e.target.value))}/>
            <input className="form-input" style={{flex:1}} type="number" placeholder="PU mill." value={l.prixUnitHtMillimes||""} onChange={e=>upL(i,"prixUnitHtMillimes",Number(e.target.value))}/>
            {lignes.length>1&&<button type="button" className="btn btn-ghost btn-sm" style={{color:"#DC2626"}} onClick={()=>rmL(i)}>✕</button>}
          </div>
        ))}
        <button type="button" className="btn btn-secondary btn-sm" onClick={addL}>+ Ligne</button>
      </div><div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"Création…":"Créer"}</button>
      </div></form>
    </div></div>
  );
}

function PayModal({factureId,onClose,onSaved}:{factureId:string;onClose:()=>void;onSaved:()=>void}) {
  const [form, setForm] = useState({montantMillimes:0,mode:"ESPECES",reference:""});
  const [saving, setSaving] = useState(false);
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setSaving(true);await addPaiement({factureId,...form});setSaving(false);onSaved();};
  return (
    <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:420}}>
      <div className="modal-header"><div className="modal-title">Paiement</div><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
      <form onSubmit={submit}><div className="modal-body">
        <div className="form-group"><label className="form-label">Montant (millimes) *</label><input className="form-input" type="number" required min={1} value={form.montantMillimes||""} onChange={e=>setForm({...form,montantMillimes:Number(e.target.value)})}/><div className="form-hint">= {formatMillimes(form.montantMillimes)}</div></div>
        <div className="form-group"><label className="form-label">Mode</label><select className="form-select" value={form.mode} onChange={e=>setForm({...form,mode:e.target.value})}>
          <option value="ESPECES">Espèces</option><option value="CHEQUE">Chèque</option><option value="VIREMENT">Virement</option><option value="EFFET">Effet</option>
        </select></div>
        <div className="form-group"><label className="form-label">Référence</label><input className="form-input" value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})} placeholder="N° chèque…"/></div>
      </div><div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"…":"Enregistrer"}</button>
      </div></form>
    </div></div>
  );
}
