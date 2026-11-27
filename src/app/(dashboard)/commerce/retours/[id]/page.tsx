"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Topbar } from "@/components/layout/Navigation";
import { getRetour } from "@/actions/commerce/retours";

function formatTnd(millimes: number): string {
  return `${(millimes / 1000).toFixed(3)} TND`;
}

export default function RetourDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [retour, setRetour] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    getRetour(id).then((res) => {
      if (res.success) setRetour(res.data);
      else setError(res.error);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return (
      <>
        <Topbar title="Fiche Retour" />
        <div className="page-content">Chargement...</div>
      </>
    );
  }

  if (!retour) {
    return (
      <>
        <Topbar title="Retour introuvable" />
        <div className="page-content">
          <div className="card">{error || "Retour introuvable."}</div>
        </div>
      </>
    );
  }

  return (
    <>
      <Topbar
        title={`Retour ${retour.numero}`}
        subtitle={`Type : ${retour.typeRetour} • ${new Date(retour.dateRetour).toLocaleString("fr-TN")}`}
      />
      <div className="page-content">
        <div style={{ marginBottom: "16px" }}>
          <Link href="/commerce/retours" className="btn btn-secondary btn-sm">
            ← Retour aux retours
          </Link>
        </div>

        <div className="card" style={{ marginBottom: "20px" }}>
          <div className="grid-2">
            <div>
              <p>
                <strong>Vente associée :</strong>{" "}
                <Link
                  href={`/commerce/ventes/${retour.venteId}`}
                  style={{ color: "#7C1D3F", fontWeight: 600 }}
                >
                  {retour.vente?.numero}
                </Link>
              </p>
              <p>
                <strong>Cliente :</strong>{" "}
                {retour.vente?.client?.nom ||
                  retour.vente?.nomContactDirect ||
                  "—"}
              </p>
              <p>
                <strong>Motif :</strong> {retour.motifDetaille || "—"}
              </p>
            </div>
            <div>
              <p>
                <strong>Frais retour perdus :</strong>{" "}
                {formatTnd(retour.fraisRetourPerdus)}
              </p>
              <p>
                <strong>Montant remboursé :</strong>{" "}
                {formatTnd(retour.montantRembourse)}
              </p>
              {retour.varianteEchange && (
                <p>
                  <strong>Variante échangée :</strong>{" "}
                  <span className="badge badge-green">
                    {retour.varianteEchange.produitFini?.nom} —{" "}
                    {retour.varianteEchange.taille} ({retour.varianteEchange.sku})
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="section-header">
            <h3 className="section-title">Pièces retournées</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Article</th>
                  <th>Taille / Couleur</th>
                  <th>Quantité</th>
                  <th>Destination</th>
                </tr>
              </thead>
              <tbody>
                {retour.lignes.map((l: any) => (
                  <tr key={l.id}>
                    <td style={{ fontFamily: "monospace" }}>{l.variante?.sku}</td>
                    <td>{l.variante?.produitFini?.nom}</td>
                    <td>
                      {l.variante?.taille} / {l.variante?.couleur}
                    </td>
                    <td>{l.quantite}</td>
                    <td>
                      <span className="badge badge-blue">{l.destination}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
