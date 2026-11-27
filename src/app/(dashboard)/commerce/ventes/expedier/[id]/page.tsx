"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Topbar } from "@/components/layout/Navigation";
import { StatutLivraison } from "@prisma/client";
import { getVente, updateLivraison } from "@/actions/commerce/ventes";

export default function ExpedierVentePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [vente, setVente] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [transporteur, setTransporteur] = useState("Aramex");
  const [numeroSuiviColis, setNumeroSuiviColis] = useState("");

  useEffect(() => {
    getVente(id).then((res) => {
      if (res.success) {
        setVente(res.data);
        setTransporteur(res.data.transporteur || "Aramex");
        setNumeroSuiviColis(res.data.numeroSuiviColis || "");
      } else {
        setError(res.error);
      }
      setLoading(false);
    });
  }, [id]);

  async function handleExpedier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await updateLivraison(id, {
      transporteur: transporteur.trim(),
      numeroSuiviColis: numeroSuiviColis.trim() || null,
      statutLivraison: StatutLivraison.EXPEDIE,
    });
    setSaving(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    router.push(`/commerce/ventes/${id}`);
  }

  if (loading) {
    return (
      <>
        <Topbar title="Expédition Colis" />
        <div className="page-content">Chargement...</div>
      </>
    );
  }

  if (!vente) {
    return (
      <>
        <Topbar title="Expédition Colis" />
        <div className="page-content">
          <div className="card">{error || "Vente introuvable."}</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Topbar
        title={`Préparation & Expédition — ${vente.numero}`}
        subtitle="Emballage, étiquetage et remise au transporteur"
      />
      <div className="page-content">
        <div className="flex items-center justify-between" style={{ marginBottom: "16px" }}>
          <Link href={`/commerce/ventes/${id}`} className="btn btn-secondary btn-sm">
            ← Retour à la vente
          </Link>
          <a
            href={`/api/pdf/bon-livraison/${id}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            Imprimer Bon de Livraison PDF
          </a>
        </div>

        {error && (
          <div className="card" style={{ background: "#FEF2F2", color: "#B91C1C", marginBottom: "16px" }}>
            {error}
          </div>
        )}

        <div className="grid-2" style={{ gap: "20px" }}>
          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Contenu à emballer</h3>
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Article</th>
                    <th>Taille</th>
                    <th>Qté</th>
                  </tr>
                </thead>
                <tbody>
                  {vente.lignes.map((l: any) => (
                    <tr key={l.id}>
                      <td style={{ fontFamily: "monospace" }}>{l.variante?.sku}</td>
                      <td>{l.variante?.produitFini?.nom} ({l.variante?.couleur})</td>
                      <td>{l.variante?.taille}</td>
                      <td style={{ fontWeight: 700 }}>{l.quantite}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="section-header">
              <h3 className="section-title">Remise au transporteur</h3>
            </div>
            <form onSubmit={handleExpedier}>
              <div className="form-group">
                <label className="form-label">Transporteur *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  value={transporteur}
                  onChange={(e) => setTransporteur(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Numéro de suivi (Tracking)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ex: ARX-998877"
                  value={numeroSuiviColis}
                  onChange={(e) => setNumeroSuiviColis(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Validation..." : "Confirmer l'expédition"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
