"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Topbar } from "@/components/layout/Navigation";
import {
  getUsers,
  createUser,
  updateUser,
  resetUserPassword,
  toggleUserStatus,
} from "@/actions/users";
import { formatDate } from "@/lib/utils";
import { Role } from "@prisma/client";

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

const ROLE_LABELS: Record<Role, { label: string; color: string }> = {
  PROPRIETAIRE: { label: "Propriétaire", color: "purple" },
  COMPTABLE: { label: "Comptable", color: "blue" },
  CHEF_ATELIER: { label: "Chef d'Atelier", color: "orange" },
  MAGASINIER: { label: "Magasinier", color: "teal" },
  VENDEUR: { label: "Vendeur", color: "green" },
};

// ── Modale Affichage Mot de Passe Temporaire (Unique) ─────────
function PasswordDisplayModal({
  title,
  userEmail,
  password,
  onClose,
}: {
  title: string;
  userEmail: string;
  password: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="alert alert-warning" style={{ marginBottom: 16 }}>
            <strong>Important :</strong> Ce mot de passe temporaire ne sera affiché <strong>qu&apos;une seule fois</strong>.
            Copiez-le et transmettez-le de façon sécurisée à l&apos;utilisateur.
          </div>

          <p style={{ fontSize: 13, marginBottom: 8 }}>
            Utilisateur : <strong>{userEmail}</strong>
          </p>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "#F3F4F6",
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: "10px 14px",
            marginBottom: 16,
          }}>
            <code style={{
              fontFamily: "monospace",
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.08em",
              color: "var(--foreground)",
              flex: 1,
              userSelect: "all",
            }}>
              {password}
            </code>
            <button
              type="button"
              className={`btn btn-sm ${copied ? "btn-primary" : "btn-secondary"}`}
              onClick={handleCopy}
            >
              {copied ? "Copié !" : "Copier"}
            </button>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            J&apos;ai bien noté le mot de passe
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Modale Création Utilisateur ───────────────────────────────
function CreateUserModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (userEmail: string, generatedPassword: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>(Role.VENDEUR);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await createUser({ name, email, role });
    setLoading(false);

    if (res.success && res.generatedPassword) {
      onCreated(email, res.generatedPassword);
    } else {
      setError(res.error || "Erreur lors de la création.");
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h2 className="modal-title">Nouvel utilisateur</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div>}

          <div className="form-group">
            <label className="form-label">Nom complet *</label>
            <input
              className="form-input"
              required
              placeholder="ex: Mohamed Trabelsi"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Adresse email *</label>
            <input
              type="email"
              className="form-input"
              required
              placeholder="ex: mohamed@monatelier.tn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Rôle d&apos;accès *</label>
            <select
              className="form-select"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              <option value={Role.PROPRIETAIRE}>Propriétaire (Accès total)</option>
              <option value={Role.COMPTABLE}>Comptable (Facturation & Achats)</option>
              <option value={Role.CHEF_ATELIER}>Chef d&apos;Atelier (Production & Commandes)</option>
              <option value={Role.MAGASINIER}>Magasinier (Stock & Matières)</option>
              <option value={Role.VENDEUR}>Vendeur (Clients & Commandes)</option>
            </select>
          </div>

          <p style={{ fontSize: 12, color: "var(--muted-foreground)", marginTop: 8 }}>
            ℹ️ Un mot de passe sécurisé de 12 caractères aléatoires sera généré automatiquement
            et affiché une seule fois à l&apos;écran après validation.
          </p>

          <div className="modal-footer" style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Création en cours…" : "Générer & Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Modale Modification Utilisateur ──────────────────────────
function EditUserModal({
  user,
  onClose,
  onUpdated,
}: {
  user: any;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<Role>(user.role);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const res = await updateUser(user.id, { name, role });
    setLoading(false);

    if (res.success) {
      onUpdated();
    } else {
      setError(res.error || "Erreur lors de la modification.");
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h2 className="modal-title">Modifier l&apos;utilisateur</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          {error && <div className="alert alert-error" style={{ marginBottom: 14 }}>{error}</div>}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" disabled value={user.email} />
          </div>

          <div className="form-group">
            <label className="form-label">Nom complet *</label>
            <input
              className="form-input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Rôle d&apos;accès *</label>
            <select
              className="form-select"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              <option value={Role.PROPRIETAIRE}>Propriétaire (Accès total)</option>
              <option value={Role.COMPTABLE}>Comptable (Facturation & Achats)</option>
              <option value={Role.CHEF_ATELIER}>Chef d&apos;Atelier (Production & Commandes)</option>
              <option value={Role.MAGASINIER}>Magasinier (Stock & Matières)</option>
              <option value={Role.VENDEUR}>Vendeur (Clients & Commandes)</option>
            </select>
          </div>

          <div className="modal-footer" style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Page Principale ──────────────────────────────────────────
export default function UtilisateursPage() {
  const { data: session, status } = useSession();
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("TOUS");
  const [loading, setLoading] = useState(true);

  // Modales
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [newPasswordData, setNewPasswordData] = useState<{ email: string; password: string; title: string } | null>(null);

  // Notifications
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await getUsers({ search, role: roleFilter });
    if (res.error) {
      setMessage({ type: "error", text: res.error });
    } else {
      setUsers(res.users);
      setTotal(res.total);
    }
    setLoading(false);
  }, [search, roleFilter]);

  useEffect(() => {
    if (session?.user?.role === "PROPRIETAIRE") {
      loadData();
    }
  }, [session, loadData]);

  // Actions
  async function handleToggleStatus(user: any) {
    const actionLabel = user.actif ? "désactiver" : "réactiver";
    if (!confirm(`Êtes-vous sûr de vouloir ${actionLabel} le compte de ${user.name} (${user.email}) ?`)) {
      return;
    }

    const res = await toggleUserStatus(user.id);
    if (res.success) {
      setMessage({
        type: "success",
        text: `Compte ${res.actif ? "réactivé" : "désactivé"} avec succès.`,
      });
      loadData();
    } else {
      setMessage({ type: "error", text: res.error || "Erreur lors du changement de statut." });
    }
  }

  async function handleResetPassword(user: any) {
    if (!confirm(`Réinitialiser le mot de passe de ${user.name} ? Un nouveau mot de passe sera généré immédiatement.`)) {
      return;
    }

    const res = await resetUserPassword(user.id);
    if (res.success && res.generatedPassword) {
      setNewPasswordData({
        email: user.email,
        password: res.generatedPassword,
        title: "Nouveau mot de passe réinitialisé",
      });
    } else {
      setMessage({ type: "error", text: res.error || "Erreur lors de la réinitialisation." });
    }
  }

  if (status === "loading") {
    return <><Topbar title="Utilisateurs" /><main className="page-content"><p>Chargement…</p></main></>;
  }

  if (session?.user?.role !== "PROPRIETAIRE") {
    return (
      <>
        <Topbar title="Utilisateurs" />
        <main className="page-content">
          <div className="alert alert-error" style={{ margin: "40px auto", maxWidth: 600 }}>
            <h3>Accès Refusé</h3>
            <p>Ce module est strictement réservé au rôle <strong>PROPRIETAIRE</strong>.</p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Topbar title="Gestion des Utilisateurs" subtitle={`${total} utilisateur${total > 1 ? "s" : ""}`} />
      <main className="page-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Utilisateurs & Accès</h1>
            <p className="page-subtitle">Comptes d&apos;accès à l&apos;application Mon Atelier et rôles de sécurité</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            <Icon path="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 7m-4 0a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M19 8v6 M22 11h-6" />
            Nouvel utilisateur
          </button>
        </div>

        {message && (
          <div className={`alert alert-${message.type}`} style={{ marginBottom: 16 }}>
            {message.text}
            <button className="btn btn-ghost btn-sm" onClick={() => setMessage(null)} style={{ marginLeft: 8 }}>✕</button>
          </div>
        )}

        {/* Filtres */}
        <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
          <input
            className="form-input"
            placeholder="Rechercher par nom ou email…"
            style={{ maxWidth: 320 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select"
            style={{ maxWidth: 200 }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="TOUS">Tous les rôles</option>
            <option value={Role.PROPRIETAIRE}>Propriétaire</option>
            <option value={Role.COMPTABLE}>Comptable</option>
            <option value={Role.CHEF_ATELIER}>Chef d&apos;Atelier</option>
            <option value={Role.MAGASINIER}>Magasinier</option>
            <option value={Role.VENDEUR}>Vendeur</option>
          </select>
        </div>

        {/* Tableau */}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Utilisateur</th>
                <th>Email</th>
                <th>Rôle</th>
                <th>Statut</th>
                <th>Date création</th>
                <th style={{ width: 140, textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>
                    Chargement des utilisateurs…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <Icon path="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" size={24} />
                      </div>
                      <div className="empty-state-title">Aucun utilisateur trouvé</div>
                      <div className="empty-state-desc">Créez un nouvel utilisateur pour accorder un accès.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((u: any) => {
                  const roleConfig = ROLE_LABELS[u.role as Role] || { label: u.role, color: "gray" };
                  const isCurrent = session?.user?.id === u.id;

                  return (
                    <tr key={u.id} style={{ opacity: u.actif ? 1 : 0.65 }}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        {isCurrent && (
                          <span style={{ fontSize: 11, color: "var(--primary)", fontWeight: 500 }}>
                            (Votre compte)
                          </span>
                        )}
                      </td>
                      <td style={{ fontFamily: "monospace", fontSize: 13 }}>{u.email}</td>
                      <td>
                        <Badge label={roleConfig.label} color={roleConfig.color} />
                      </td>
                      <td>
                        {u.actif ? (
                          <Badge label="Actif" color="green" />
                        ) : (
                          <Badge label="Désactivé" color="red" />
                        )}
                      </td>
                      <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
                        {formatDate(u.createdAt)}
                      </td>
                      <td>
                        <div className="flex gap-2 justify-end">
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setEditingUser(u)}
                            title="Modifier nom et rôle"
                          >
                            <Icon path="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleResetPassword(u)}
                            title="Générer un nouveau mot de passe"
                          >
                            <Icon path="M21 2l-2 2m-1.5 1.5L4 19l-2 3 3-2 13.5-13.5 M15 5l4 4" />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            style={{ color: u.actif ? "#DC2626" : "#16A34A" }}
                            disabled={isCurrent}
                            onClick={() => handleToggleStatus(u)}
                            title={isCurrent ? "Vous ne pouvez pas désactiver votre propre compte" : (u.actif ? "Désactiver le compte" : "Réactiver le compte")}
                          >
                            {u.actif ? (
                              <Icon path="M18.36 6.64a9 9 0 1 1-12.73 0 M12 2v10" />
                            ) : (
                              <Icon path="M5 13l4 4L19 7" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Modale de création */}
        {showCreateModal && (
          <CreateUserModal
            onClose={() => setShowCreateModal(false)}
            onCreated={(email, pwd) => {
              setShowCreateModal(false);
              loadData();
              setNewPasswordData({
                email,
                password: pwd,
                title: "Compte créé — Mot de passe temporaire",
              });
            }}
          />
        )}

        {/* Modale d'édition */}
        {editingUser && (
          <EditUserModal
            user={editingUser}
            onClose={() => setEditingUser(null)}
            onUpdated={() => {
              setEditingUser(null);
              setMessage({ type: "success", text: "Utilisateur mis à jour avec succès." });
              loadData();
            }}
          />
        )}

        {/* Modale d'affichage unique du mot de passe */}
        {newPasswordData && (
          <PasswordDisplayModal
            title={newPasswordData.title}
            userEmail={newPasswordData.email}
            password={newPasswordData.password}
            onClose={() => setNewPasswordData(null)}
          />
        )}
      </main>
    </>
  );
}
