import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";

import { searchChevaux } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const term = (params.q ?? "").trim();
  const results = term.length >= 2 ? await searchChevaux(term) : [];

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Recherche</p>
          <h1>Trouver un cheval</h1>
          <p className="muted small">
            Recherche par nom sur les chevaux déjà collectés. Deux caractères minimum.
          </p>
        </div>
      </div>

      <form method="get" className="search-form">
        <input
          type="search"
          name="q"
          defaultValue={term}
          placeholder="Nom du cheval, par exemple KAMARO DU DONJON"
          className="input"
          autoFocus
        />
        <button type="submit" className="button">
          Rechercher
        </button>
      </form>

      {term.length > 0 && term.length < 2 ? (
        <div className="notice">Saisissez au moins deux caractères.</div>
      ) : null}

      {term.length >= 2 ? (
        results.length === 0 ? (
          <div className="empty">
            Aucun cheval ne correspond à « {term} » dans la base.
          </div>
        ) : (
          <div className="card">
            <h2>
              {results.length} résultat{results.length > 1 ? "s" : ""}
            </h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Cheval</th>
                    <th>Race</th>
                    <th>Sexe</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((hit) => (
                    <tr key={hit.id_cheval}>
                      <td>
                        <span className="nom-avec-avatar">
                          <AvatarCheval nom={hit.nom} taille={26} />
                          <Link href={`/chevaux/${encodeURIComponent(hit.id_cheval)}`}>
                            {hit.nom}
                          </Link>
                        </span>
                      </td>
                      <td className="small muted">{hit.race ?? "—"}</td>
                      <td className="small muted">{hit.sexe ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
