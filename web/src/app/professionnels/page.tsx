import Link from "next/link";

import { VerrouPage } from "@/components/reserve";

import { formatProbability } from "@/lib/format";
import { listeProfessionnels, type Professionnel } from "@/lib/queries";

import { suisPremium } from "@/lib/premium";

export const dynamic = "force-dynamic";

const LIBELLES: Record<Professionnel, { titre: string; singulier: string; pluriel: string }> = {
  drivers: { titre: "Drivers et jockeys", singulier: "driver", pluriel: "drivers" },
  entraineurs: { titre: "Entraîneurs", singulier: "entraîneur", pluriel: "entraîneurs" },
};

function roleDemande(valeur: string | undefined): Professionnel {
  return valeur === "entraineurs" ? "entraineurs" : "drivers";
}

export default async function ProfessionnelsPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; q?: string }>;
}) {
  if (!(await suisPremium())) {
    return (
      <VerrouPage
        eyebrow="Professionnels"
        titre="Drivers, jockeys et entraîneurs"
        description="Les statistiques des professionnels, leurs résultats par hippodrome et par discipline, et l'évolution de leurs performances."
        points={[
          "Classements des drivers, jockeys et entraîneurs.",
          "Fiche individuelle : historique, victoires, podiums, taux.",
          "Résultats par hippodrome et par discipline.",
        ]}
      />
    );
  }

  const params = await searchParams;
  const role = roleDemande(params.role);
  const recherche = params.q && params.q.trim().length > 0 ? params.q.trim() : null;
  const personnes = await listeProfessionnels(role, recherche);
  const libelle = LIBELLES[role];

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Professionnels</p>
          <h1>{libelle.titre}</h1>
          <p className="muted small">
            {personnes.length} {personnes.length > 1 ? libelle.pluriel : libelle.singulier} · courses
            au trot dont l&apos;arrivée est définitive · classement par victoires
          </p>
        </div>
      </div>

      <div className="tabs">
        <Link href="/professionnels?role=drivers" className={role === "drivers" ? "tab actif" : "tab"}>
          Drivers et jockeys
        </Link>
        <Link
          href="/professionnels?role=entraineurs"
          className={role === "entraineurs" ? "tab actif" : "tab"}
        >
          Entraîneurs
        </Link>
      </div>

      <form method="get" className="search-form" style={{ marginBottom: 20 }}>
        <input type="hidden" name="role" value={role} />
        <input
          type="search"
          name="q"
          placeholder={`Nom d'un ${libelle.singulier}…`}
          defaultValue={recherche ?? ""}
          className="input"
        />
        <button type="submit" className="button">
          Rechercher
        </button>
        <Link href={`/professionnels?role=${role}`} className="button ghost">
          Tout voir
        </Link>
      </form>

      {personnes.length === 0 ? (
        <div className="empty">
          <p>Aucun résultat pour « {recherche} ».</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th className="num">Courses</th>
                  <th className="num">Victoires</th>
                  <th className="num">Podiums</th>
                  <th className="num">Taux victoire</th>
                  <th className="num">Taux podium</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {personnes.map((personne) => (
                  <tr key={personne.nom} className="ligne-lien">
                    <td>
                      <Link
                        href={`/professionnels/${role}/${encodeURIComponent(personne.nom)}`}
                        className="etiree"
                      >
                        {personne.nom}
                      </Link>
                    </td>
                    <td className="num">{personne.departs}</td>
                    <td className="num">{personne.victoires}</td>
                    <td className="num">{personne.places}</td>
                    <td className="num">{formatProbability(personne.taux / 100)}</td>
                    <td className="num">{formatProbability(personne.taux_place / 100)}</td>
                    <td className="chev-cell" aria-hidden="true">
                      <span className="chev">›</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
