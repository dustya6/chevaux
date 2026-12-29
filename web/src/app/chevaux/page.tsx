import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";

import { formatProbability } from "@/lib/format";
import { catalogueChevaux } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ChevauxPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const recherche = params.q && params.q.trim().length > 0 ? params.q.trim() : null;
  const chevaux = await catalogueChevaux(recherche);
  const avecCourses = chevaux.filter((cheval) => cheval.departs > 0).length;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Chevaux</p>
          <h1>Le catalogue</h1>
          <p className="muted small">
            {chevaux.length} {chevaux.length > 1 ? "chevaux affichés" : "cheval affiché"} ·{" "}
            {avecCourses} avec au moins une course mesurée · classement par victoires
          </p>
        </div>
      </div>

      <form method="get" className="search-form" style={{ marginBottom: 20 }}>
        <input
          type="search"
          name="q"
          placeholder="Nom du cheval…"
          defaultValue={recherche ?? ""}
          className="input"
        />
        <button type="submit" className="button">
          Rechercher
        </button>
        <Link href="/chevaux" className="button ghost">
          Tout voir
        </Link>
      </form>

      {chevaux.length === 0 ? (
        <div className="empty">
          <p>
            Aucun cheval ne correspond à « {recherche} ». Essaie une partie du nom, sans accent.
          </p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cheval</th>
                  <th className="num">Courses</th>
                  <th className="num">Victoires</th>
                  <th className="num">Podiums</th>
                  <th className="num">Taux</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {chevaux.map((cheval) => (
                  <tr key={cheval.id_cheval} className="ligne-lien">
                    <td>
                      <span className="nom-avec-avatar">
                        <AvatarCheval nom={cheval.nom} taille={24} />
                        <Link
                          href={`/chevaux/${encodeURIComponent(cheval.id_cheval)}`}
                          className="etiree"
                        >
                          {cheval.nom}
                        </Link>
                      </span>
                    </td>
                    <td className="num">{cheval.departs}</td>
                    <td className="num">{cheval.victoires}</td>
                    <td className="num">{cheval.places}</td>
                    <td className="num">
                      {formatProbability(cheval.taux === null ? null : cheval.taux / 100)}
                    </td>
                    <td className="chev-cell" aria-hidden="true">
                      <span className="chev">›</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>
            Les statistiques ne comptent que les courses dont l&apos;arrivée est définitive, et
            seulement le trot. Un cheval sans course mesurée apparaît avec des compteurs à zéro.
          </p>
        </div>
      )}
    </div>
  );
}
