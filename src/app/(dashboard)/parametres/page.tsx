"use client";
import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/Navigation";
import { getSociete, upsertSociete, getUsers, updateUserRole, toggleUserActif } from "@/actions/parametres";
import { formatMillimes } from "@/lib/utils";

function Icon({ path, size = 16 }: { path: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d={path} /></svg>;
}
function Badge({ label, color }: { label: string; color: string }) {
  return <span className={`badge badge-${color}`}>{label}</span>;
}

const ROLES: Record<string, string> = {
  PROPRIETAIRE: "Propriétaire",
  COMPTABLE: "Comptable",
  CHEF_ATELIER: "Chef d'atelier",
  MAGASINIER: "Magasinier",
  VENDEUR: "Vendeur",
};

export default function ParametresPage() {
  const [tab, setTab] = useState<"societe" | "users">("societe");
  const [societe, setSociete] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [form, setForm] = useState({
    raisonSociale: "",
    matriculeFiscal: "",
    registreCommerce: "",
    adresse: "",
    telephone: "",
    email: "",
    rib: "",
    tvaDefaut: 19,
    timbreFiscal: 1000,
    timbreActif: true,
    rasDefaut: 0,
    rasActif: false,
    rasSeuilMillimes: 1000000,
    frauxGenerauxPct: 15,
    margeCiblePct: 30,
  });

  const loadSociete = useCallback(async () => {
    setLoading(true);
    const s = await getSociete();
    if (s) {
      setSociete(s);
      setForm({
        raisonSociale: s.raisonSociale || "",
        matriculeFiscal: s.matriculeFiscal || "",
        registreCommerce: s.registreCommerce || "",
        adresse: s.adresse || "",
        telephone: s.telephone || "",
        email: s.email || "",
        rib: s.rib || "",
        tvaDefaut: s.tvaDefaut ?? 19,
        timbreFiscal: s.timbreFiscal ?? 1000,
        timbreActif: s.timbreActif ?? true,
        rasDefaut: s.rasDefaut ?? 0,
        rasActif: s.rasActif ?? false,
        rasSeuilMillimes: s.rasSeuilMillimes ?? 1000000,
        frauxGenerauxPct: s.frauxGenerauxPct ?? 15,
        margeCiblePct: s.margeCiblePct ?? 30,
      });
    }
    setLoading(false);
  }, []);

  const loadUsers = useCallback(async () => {
    const u = await getUsers();
    setUsers(u);
  }, []);

  useEffect(() => {
    if (tab === "societe") loadSociete();
    else loadUsers();
  }, [tab, loadSociete, loadUsers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await upsertSociete(form);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <Topbar title="Paramètres" subtitle="Configuration de l'atelier" />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Paramètres</h1>
            <p className="page-subtitle">Société, TVA, timbre fiscal et utilisateurs</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2" style={{ marginBottom: 24 }}>
          <button className={`btn ${tab === "societe" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => setTab("societe")}>
            <Icon path="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /> Société
          </button>
          <button className={`btn ${tab === "users" ? "btn-primary" : "btn-secondary"} btn-sm`} onClick={() => setTab("users")}>
            <Icon path="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /> Utilisateurs
          </button>
        </div>

        {tab === "societe" && (
          loading ? (
            <div style={{ textAlign: "center", padding: 60, color: "var(--muted-foreground)" }}>Chargement…</div>
          ) : (
            <form onSubmit={handleSubmit}>
              {/* Infos générales */}
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="section-title" style={{ marginBottom: 16 }}>Informations générales</div>
                <div className="form-group">
                  <label className="form-label">Raison sociale *</label>
                  <input className="form-input" required value={form.raisonSociale} onChange={e => setForm({ ...form, raisonSociale: e.target.value })} placeholder="Mon Atelier SARL" />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Matricule fiscal</label>
                    <input className="form-input" value={form.matriculeFiscal} onChange={e => setForm({ ...form, matriculeFiscal: e.target.value })} placeholder="000/A/B/000" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Registre de commerce</label>
                    <input className="form-input" value={form.registreCommerce} onChange={e => setForm({ ...form, registreCommerce: e.target.value })} />
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Téléphone</label>
                    <input className="form-input" value={form.telephone} onChange={e => setForm({ ...form, telephone: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input className="form-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Adresse</label>
                  <textarea className="form-textarea" rows={2} value={form.adresse} onChange={e => setForm({ ...form, adresse: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">RIB bancaire</label>
                  <input className="form-input" value={form.rib} onChange={e => setForm({ ...form, rib: e.target.value })} placeholder="00 000 0000000000 00" />
                </div>
              </div>

              {/* Paramètres fiscaux */}
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="section-title" style={{ marginBottom: 16 }}>Paramètres fiscaux (Tunisie)</div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">TVA par défaut (%)</label>
                    <input className="form-input" type="number" min={0} max={100} value={form.tvaDefaut} onChange={e => setForm({ ...form, tvaDefaut: Number(e.target.value) })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Timbre fiscal (millimes)</label>
                    <input className="form-input" type="number" min={0} value={form.timbreFiscal} onChange={e => setForm({ ...form, timbreFiscal: Number(e.target.value) })} />
                    <div className="form-hint">= {formatMillimes(form.timbreFiscal)}</div>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                    <input type="checkbox" checked={form.timbreActif} onChange={e => setForm({ ...form, timbreActif: e.target.checked })} style={{ width: 16, height: 16 }} />
                    Activer le timbre fiscal automatiquement sur les factures
                  </label>
                </div>

                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 8 }}>
                  <div className="form-group">
                    <label className="form-label" style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
                      <input type="checkbox" checked={form.rasActif} onChange={e => setForm({ ...form, rasActif: e.target.checked })} style={{ width: 16, height: 16 }} />
                      Activer la retenue à la source (RAS)
                    </label>
                  </div>
                  {form.rasActif && (
                    <div className="grid-2">
                      <div className="form-group">
                        <label className="form-label">Taux RAS (%)</label>
                        <input className="form-input" type="number" min={0} max={100} value={form.rasDefaut} onChange={e => setForm({ ...form, rasDefaut: Number(e.target.value) })} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Seuil d'application RAS (millimes)</label>
                        <input className="form-input" type="number" min={0} value={form.rasSeuilMillimes} onChange={e => setForm({ ...form, rasSeuilMillimes: Number(e.target.value) })} />
                        <div className="form-hint">= {formatMillimes(form.rasSeuilMillimes)}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Paramètres de production */}
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="section-title" style={{ marginBottom: 16 }}>Coût de revient & Rentabilité</div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Frais généraux (%)</label>
                    <input className="form-input" type="number" min={0} max={100} value={form.frauxGenerauxPct} onChange={e => setForm({ ...form, frauxGenerauxPct: Number(e.target.value) })} />
                    <div className="form-hint">Appliqué sur coût matières pour calculer le coût de revient</div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Marge cible (%)</label>
                    <input className="form-input" type="number" min={0} max={200} value={form.margeCiblePct} onChange={e => setForm({ ...form, margeCiblePct: Number(e.target.value) })} />
                    <div className="form-hint">Utilisé pour suggérer un prix de vente</div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Enregistrement…" : saved ? "✓ Enregistré" : "Enregistrer"}
                </button>
              </div>
            </form>
          )
        )}

        {tab === "users" && (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Email</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Créé le</th>
                  <th style={{ width: 160 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>Aucun utilisateur</td></tr>
                ) : users.map((u: any) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{u.email}</td>
                    <td>
                      <select
                        className="form-select"
                        style={{ fontSize: 12, padding: "4px 8px", maxWidth: 160 }}
                        value={u.role}
                        onChange={async e => {
                          await updateUserRole(u.id, e.target.value);
                          loadUsers();
                        }}
                      >
                        {Object.keys(ROLES).map(r => <option key={r} value={r}>{ROLES[r]}</option>)}
                      </select>
                    </td>
                    <td>
                      <Badge label={u.actif ? "Actif" : "Inactif"} color={u.actif ? "green" : "red"} />
                    </td>
                    <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                      {new Date(u.createdAt).toLocaleDateString("fr-FR")}
                    </td>
                    <td>
                      <button
                        className={`btn btn-sm ${u.actif ? "btn-danger" : "btn-secondary"}`}
                        onClick={async () => { await toggleUserActif(u.id, !u.actif); loadUsers(); }}
                      >
                        {u.actif ? "Désactiver" : "Activer"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </>
  );
}
