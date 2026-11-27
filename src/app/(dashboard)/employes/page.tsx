"use client";
import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getEmployes, createEmploye, updateEmploye, deleteEmploye, toggleEmployeActif } from "@/actions/employes";
import { formatMillimes, formatDateShort } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const POSTES = ["TOUS","COUPEUR","COUTURIER","FINISSEUR","REPASSEUSE","CONTROLEUR","AUTRE"];
const posteLabels: Record<string,string> = {COUPEUR:"Coupeur",COUTURIER:"Couturier",FINISSEUR:"Finisseur",REPASSEUSE:"Repasseuse",CONTROLEUR:"Contrôleur",AUTRE:"Autre"};
const modeLabels: Record<string,string> = {MENSUEL:"Mensuel",JOURNALIER:"Journalier",A_LA_PIECE:"À la pièce"};

export default function EmployesPage() {
  const [employes, setEmployes] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [posteFilter, setPosteFilter] = useState("TOUS");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editEmploye, setEditEmploye] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await getEmployes({ search, poste: posteFilter });
    setEmployes(r.employes); setTotal(r.total); setLoading(false);
  }, [search, posteFilter]);

  useEffect(() => { load(); }, [load]);

  const actifs = employes.filter(e => e.actif).length;

  const handleDelete = async () => {
    if (!deleteId) return;
    await deleteEmploye(deleteId);
    setDeleteId(null);
    load();
  };

  return (
    <>
      <Topbar title="Employés" subtitle={`${total} employé${total>1?"s":""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestion des employés</h1>
            <p className="page-subtitle">Équipe, postes et rémunération</p>
          </div>
          <button className="btn btn-primary" onClick={() => { setEditEmploye(null); setShowModal(true); }}>
            <Icon path="M12 5v14M5 12h14" /> Nouvel employé
          </button>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-icon brand"><Icon path="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 3m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0" size={20}/></div>
            <div><div className="kpi-label">Total employés</div><div className="kpi-value">{total}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Icon path="M22 11.08V12a10 10 0 1 1-5.93-9.14" size={20}/></div>
            <div><div className="kpi-label">Actifs</div><div className="kpi-value">{actifs}</div></div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon orange"><Icon path="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" size={20}/></div>
            <div><div className="kpi-label">Inactifs</div><div className="kpi-value">{total - actifs}</div></div>
          </div>
        </div>

        <div className="flex items-center gap-3" style={{marginBottom:20}}>
          <input className="form-input" placeholder="Rechercher…" style={{maxWidth:280}} value={search} onChange={e=>setSearch(e.target.value)} />
          <select className="form-select" style={{maxWidth:180}} value={posteFilter} onChange={e=>setPosteFilter(e.target.value)}>
            {POSTES.map(p=><option key={p} value={p}>{p==="TOUS"?"Tous les postes":posteLabels[p]||p}</option>)}
          </select>
        </div>

        <div className="table-wrapper">
          <table>
            <thead><tr><th>Nom</th><th>Poste</th><th>Mode</th><th>Salaire base</th><th>Embauche</th><th>Étapes</th><th>Statut</th><th style={{width:120}}>Actions</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8} style={{textAlign:"center",padding:40,color:"var(--muted-foreground)"}}>Chargement…</td></tr>
              : employes.length===0 ? <tr><td colSpan={8}><div className="empty-state"><div className="empty-state-icon"><Icon path="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" size={24}/></div><div className="empty-state-title">Aucun employé</div><div className="empty-state-desc">Ajoutez les membres de votre équipe.</div></div></td></tr>
              : employes.map((emp:any)=>(
                <tr key={emp.id}>
                  <td style={{fontWeight:600}}>{emp.nom} {emp.prenom}</td>
                  <td><Badge label={posteLabels[emp.poste]||emp.poste} color="brand" /></td>
                  <td style={{fontSize:12,color:"var(--muted-foreground)"}}>{modeLabels[emp.modeRemuneration]||emp.modeRemuneration}</td>
                  <td style={{fontWeight:500}}>{formatMillimes(emp.salaireBase)}</td>
                  <td style={{fontSize:12,color:"var(--muted-foreground)"}}>{formatDateShort(emp.dateEmbauche)}</td>
                  <td><Badge label={`${emp._count.etapes}`} color="gray" /></td>
                  <td>
                    <button className={`btn btn-sm ${emp.actif?"btn-secondary":"btn-danger"}`} onClick={async()=>{await toggleEmployeActif(emp.id,!emp.actif);load();}}>
                      {emp.actif?"Actif":"Inactif"}
                    </button>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-ghost btn-sm" onClick={() => { setEditEmploye(emp); setShowModal(true); }} title="Modifier">
                        <Icon path="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      </button>
                      <button className="btn btn-ghost btn-sm" style={{color:"#DC2626"}} onClick={()=>setDeleteId(emp.id)} title="Supprimer">
                        <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showModal && <EmpModal employe={editEmploye} onClose={()=>setShowModal(false)} onSaved={()=>{setShowModal(false);load();}} />}

        {deleteId && (
          <div className="modal-backdrop" onClick={() => setDeleteId(null)}>
            <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
              <div className="modal-header">
                <div className="modal-title">Confirmer la suppression</div>
              </div>
              <div className="modal-body">
                <p style={{ color: "var(--muted-foreground)" }}>L'employé sera archivé et ne sera plus visible dans la liste.</p>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Annuler</button>
                <button className="btn btn-danger" onClick={handleDelete}>Supprimer</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

function EmpModal({ employe, onClose, onSaved }: { employe: any | null; onClose: ()=>void; onSaved: ()=>void }) {
  const [form, setForm] = useState({
    nom: employe?.nom || "",
    prenom: employe?.prenom || "",
    poste: employe?.poste || "COUTURIER",
    telephone: employe?.telephone || "",
    email: employe?.email || "",
    dateEmbauche: employe?.dateEmbauche ? new Date(employe.dateEmbauche).toISOString().split("T")[0] : "",
    modeRemuneration: employe?.modeRemuneration || "MENSUEL",
    salaireBase: employe?.salaireBase || 0,
  });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    if (employe) {
      await updateEmploye(employe.id, form);
    } else {
      await createEmploye(form);
    }
    setSaving(false);
    onSaved();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}>
      <div className="modal-header">
        <div className="modal-title">{employe ? "Modifier l'employé" : "Nouvel employé"}</div>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
      </div>
      <form onSubmit={submit}><div className="modal-body">
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Nom *</label><input className="form-input" required value={form.nom} onChange={e=>setForm({...form,nom:e.target.value})}/></div>
          <div className="form-group"><label className="form-label">Prénom *</label><input className="form-input" required value={form.prenom} onChange={e=>setForm({...form,prenom:e.target.value})}/></div>
        </div>
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Poste</label><select className="form-select" value={form.poste} onChange={e=>setForm({...form,poste:e.target.value})}>
            {POSTES.filter(p=>p!=="TOUS").map(p=><option key={p} value={p}>{posteLabels[p]||p}</option>)}
          </select></div>
          <div className="form-group"><label className="form-label">Date embauche</label><input className="form-input" type="date" value={form.dateEmbauche} onChange={e=>setForm({...form,dateEmbauche:e.target.value})}/></div>
        </div>
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Mode rémunération</label><select className="form-select" value={form.modeRemuneration} onChange={e=>setForm({...form,modeRemuneration:e.target.value})}>
            <option value="MENSUEL">Mensuel</option><option value="JOURNALIER">Journalier</option><option value="A_LA_PIECE">À la pièce</option>
          </select></div>
          <div className="form-group"><label className="form-label">Salaire base (mill.)</label>
            <input className="form-input" type="number" min={0} value={form.salaireBase||""} onChange={e=>setForm({...form,salaireBase:Number(e.target.value)})}/>
            <div className="form-hint">= {formatMillimes(form.salaireBase)}</div>
          </div>
        </div>
        <div className="grid-2">
          <div className="form-group"><label className="form-label">Téléphone</label><input className="form-input" value={form.telephone} onChange={e=>setForm({...form,telephone:e.target.value})}/></div>
          <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></div>
        </div>
      </div><div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving?"Enregistrement…": employe ? "Modifier" : "Créer"}</button>
      </div></form>
    </div></div>
  );
}
