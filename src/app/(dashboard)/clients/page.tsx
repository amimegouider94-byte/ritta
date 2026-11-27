"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import {
  getClients,
  createClient,
  updateClient,
  deleteClient,
  type ClientListItem,
} from "@/actions/clients";
import { formatDate } from "@/lib/utils";
import { ClientModal } from "@/components/clients/ClientModal";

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

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("TOUS");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editClient, setEditClient] = useState<ClientListItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    const result = await getClients({ search, type: typeFilter, page });
    setClients(result.clients);
    setTotal(result.total);
    setLoading(false);
  }, [search, typeFilter, page]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const handleDelete = async () => {
    if (!deleteId) return;
    await deleteClient(deleteId);
    setDeleteId(null);
    loadClients();
  };

  return (
    <>
      <Topbar title="Clients" subtitle={`${total} client${total > 1 ? "s" : ""}`} />
      <main className="page-content">
        {/* Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestion des clients</h1>
            <p className="page-subtitle">Gérez votre portefeuille clients, leurs fiches et leurs mesures</p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditClient(null);
              setShowModal(true);
            }}
          >
            <Icon path="M12 5v14M5 12h14" /> Nouveau client
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3" style={{ marginBottom: 20 }}>
          <input
            className="form-input"
            placeholder="Rechercher par nom, téléphone, email…"
            style={{ maxWidth: 320 }}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className="form-select"
            style={{ maxWidth: 180 }}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="TOUS">Tous les types</option>
            <option value="PARTICULIER">Particulier</option>
            <option value="PROFESSIONNEL">Professionnel</option>
          </select>
        </div>

        {/* Table */}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Type</th>
                <th>Téléphone</th>
                <th>Email</th>
                <th>Commandes</th>
                <th>Créé le</th>
                <th style={{ width: 110 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 40, color: "var(--muted-foreground)" }}>
                    Chargement…
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <div className="empty-state-icon">
                        <Icon path="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" size={24} />
                      </div>
                      <div className="empty-state-title">Aucun client trouvé</div>
                      <div className="empty-state-desc">Commencez par ajouter votre premier client.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link
                        href={`/clients/${c.id}`}
                        className="hover:underline"
                        style={{ fontWeight: 600, color: "var(--foreground)" }}
                      >
                        {c.nom} {c.prenom || ""}
                      </Link>
                      {c.adresse && (
                        <div style={{ fontSize: 12, color: "var(--muted-foreground)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {c.adresse}
                        </div>
                      )}
                    </td>
                    <td>
                      <Badge
                        label={c.type === "PARTICULIER" ? "Particulier" : "Professionnel"}
                        color={c.type === "PARTICULIER" ? "blue" : "brand"}
                      />
                    </td>
                    <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{c.telephone || "—"}</td>
                    <td style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{c.email || "—"}</td>
                    <td>
                      <Badge label={`${c._count.commandes}`} color="gray" />
                    </td>
                    <td style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{formatDate(c.createdAt)}</td>
                    <td>
                      <div className="flex gap-2">
                        <Link
                          href={`/clients/${c.id}`}
                          className="btn btn-ghost btn-sm"
                          title="Voir la fiche client et mesures"
                        >
                          <Icon path="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                        </Link>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditClient(c);
                            setShowModal(true);
                          }}
                          title="Modifier"
                        >
                          <Icon path="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setDeleteId(c.id)}
                          title="Supprimer"
                          style={{ color: "#DC2626" }}
                        >
                          <Icon path="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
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

        {/* Create/Edit Modal */}
        {showModal && (
          <ClientModal
            key={editClient?.id || "new"}
            client={editClient}
            onClose={() => setShowModal(false)}
            onSaved={() => {
              setShowModal(false);
              loadClients();
            }}
          />
        )}

        {/* Delete Confirmation */}
        {deleteId && (
          <div className="modal-backdrop" onClick={() => setDeleteId(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
              <div className="modal-header">
                <div className="modal-title">Confirmer l'archivage</div>
              </div>
              <div className="modal-body">
                <p style={{ color: "var(--muted-foreground)" }}>
                  Cette action archivera le client (suppression logique). Vous pourrez toujours consulter ses factures et commandes historiques.
                </p>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>
                  Annuler
                </button>
                <button className="btn btn-danger" onClick={handleDelete}>
                  Archiver le client
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
