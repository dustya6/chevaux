import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";
import { VerrouPage } from "@/components/reserve";

import {
  analyser,
  couleurCheval,
  distanceFavoriteExacte,
  formaterDernieres,
  libellePiste,
  profil,
  tauxTop5,
  type ProfilCheval,
  type Repartition,
} from "@/lib/comparaison";
import {
  catalogueChevaux,
  nomsChevaux,
  partantsDeLaCourse,
  sortiesDesChevaux,
  statsProfessionnelsPeriode,
  type ChevalNom,
} from "@/lib/queries";

import { suisPremium } from "@/lib/premium";

export const dynamic = "force-dynamic";

const MAX_CHEVAUX = 5;

function lienComparer(ids: string[]): string {
  const propres = ids.filter(Boolean).map((id) => encodeURIComponent(id));
  return propres.length > 0 ? `/comparer?ids=${propres.join(",")}` : "/comparer";
}

function analyserIds(brut: string | string[] | undefined): string[] {
  const valeurs = Array.isArray(brut) ? brut : brut ? brut.split(",") : [];
  return [...new Set(valeurs.map((valeur) => valeur.trim()).filter(Boolean))].slice(0, MAX_CHEVAUX);
}

function Barre({ pourcentage, couleur }: { pourcentage: number; couleur: string }) {
  const largeur = Math.max(0, Math.min(100, pourcentage));
  return (
    <span className="compare-barre">
      <span className="compare-barre-remplie" style={{ width: `${largeur}%`, background: couleur }} />
    </span>
  );
}

function Repartitions({
  lignes,
  couleur,
  libelle,
  transforme = (cle: string) => cle,
}: {
  lignes: Repartition[];
  couleur: string;
  libelle: (cle: string) => string;
  transforme?: (cle: string) => string;
}) {
  if (lignes.length === 0) {
    return <p className="small muted">Pas assez de courses.</p>;
  }
  return (
    <div className="stack" style={{ gap: 6 }}>
      {lignes.slice(0, 5).map((ligne) => (
        <div key={ligne.cle} className="compare-ligne">
          <span className="compare-cle" title={transforme(libelle(ligne.cle))}>
            {transforme(libelle(ligne.cle))}
          </span>
          <Barre pourcentage={ligne.taux_podium} couleur={couleur} />
          <span className="small muted num nowrap" title={`${ligne.podiums} podiums en ${ligne.courses} courses`}>
            {ligne.podiums}/{ligne.courses}
          </span>
        </div>
      ))}
    </div>
  );
}

function Evolution({ profilCheval, couleur }: { profilCheval: ProfilCheval; couleur: string }) {
  const sorties = [...profilCheval.dernieres].reverse();
  if (sorties.length === 0) {
    return <p className="small muted">Aucune course enregistrée.</p>;
  }
  return (
    <div className="compare-colonnes">
      {sorties.map((sortie, index) => {
        const place = sortie.place;
        const hauteur = place === null ? 8 : Math.max(12, Math.round(100 - (place - 1) * 10));
        return (
          <span key={index} className="compare-colonne" title={`${sortie.hippodrome ?? ""} · ${sortie.date_course}`}>
            <span
              className="compare-colonne-barre"
              style={{
                height: `${hauteur}%`,
                background: place === null ? "var(--red-soft)" : couleur,
                opacity: place !== null && place <= 3 ? 1 : 0.55,
              }}
            />
            <span className="compare-colonne-label">{place === null ? "D" : place}</span>
          </span>
        );
      })}
    </div>
  );
}

export default async function ComparerPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[]; q?: string; course?: string }>;
}) {
  if (!(await suisPremium())) {
    return (
      <VerrouPage
        eyebrow="Comparer"
        titre="Comparer deux à cinq chevaux"
        description="Le comparateur croise les profils, les répartitions par distance, par hippodrome et par piste, puis produit une analyse automatique des différences."
        points={[
          "Comparaison de 2 à 5 chevaux, chacun avec sa couleur.",
          "Tableau des courses, victoires, podiums, taux et distance préférée.",
          "Graphiques de répartition et analyse rédigée des points forts et des limites.",
          "Comparaison directe de tous les partants d'une course.",
        ]}
      />
    );
  }

  const params = await searchParams;
  const ids = analyserIds(params.ids);
  const recherche = params.q && params.q.trim().length > 0 ? params.q.trim() : null;
  const courseId = params.course ? Number.parseInt(params.course, 10) : null;

  const [sorties, noms, suggestions] = await Promise.all([
    sortiesDesChevaux(ids),
    nomsChevaux(ids),
    catalogueChevaux(recherche, 12),
  ]);
  const partantsCourse =
    courseId !== null && Number.isFinite(courseId) ? await partantsDeLaCourse(courseId) : [];

  const nomParId = new Map<string, string>(noms.map((ligne: ChevalNom) => [ligne.id_cheval, ligne.nom]));
  const sortiesParId = new Map<string, typeof sorties>();
  for (const sortie of sorties) {
    sortiesParId.set(sortie.cheval_id, [...(sortiesParId.get(sortie.cheval_id) ?? []), sortie]);
  }

  const couleursPrises: string[] = [];
  const chevaux = ids.map((id) => {
    const nom = nomParId.get(id) ?? id;
    const couleur = couleurCheval(id, couleursPrises);
    couleursPrises.push(couleur);
    return {
      cheval_id: id,
      nom,
      couleur,
      profil: profil(sortiesParId.get(id) ?? []),
    };
  });
  const analyses = analyser(chevaux);

  const driversPrincipaux = chevaux
    .map((cheval) => cheval.profil.driver_principal?.nom)
    .filter((nom): nom is string => Boolean(nom));
  const entraineursPrincipaux = chevaux
    .map((cheval) => cheval.profil.entraineur_principal?.nom)
    .filter((nom): nom is string => Boolean(nom));
  const [statsDrivers, statsEntraineurs] = await Promise.all([
    statsProfessionnelsPeriode("drivers", driversPrincipaux, 12),
    statsProfessionnelsPeriode("entraineurs", entraineursPrincipaux, 12),
  ]);
  const driverParNom = new Map(statsDrivers.map((ligne) => [ligne.nom, ligne]));
  const entraineurParNom = new Map(statsEntraineurs.map((ligne) => [ligne.nom, ligne]));
  const lienSans = (id: string) => lienComparer(ids.filter((element) => element !== id));

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Comparer</p>
          <h1>Comparateur de chevaux</h1>
          <p className="muted small">
            Deux à cinq chevaux, chacun avec sa couleur. Toutes les valeurs proviennent des courses
            dont l&apos;arrivée est définitive.
          </p>
        </div>
      </div>

      {partantsCourse.length > 0 ? (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2>Partants de la course</h2>
          <p className="small muted" style={{ marginBottom: 10 }}>
            Clique sur un partant pour l&apos;ajouter au comparatif.
          </p>
          <div className="pill-row">
            {partantsCourse.map((partant) => {
              const dejaLa = ids.includes(partant.id_cheval);
              const complet = ids.length >= MAX_CHEVAUX;
              return (
                <Link
                  key={partant.num_pmu}
                  href={
                    dejaLa || complet ? lienComparer(ids) : lienComparer([...ids, partant.id_cheval])
                  }
                  className={dejaLa ? "tab actif" : "tab"}
                >
                  {partant.num_pmu} · {partant.nom}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}

      {chevaux.length > 0 ? (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <h2>Chevaux comparés</h2>
            <div className="pill-row" style={{ marginTop: 10 }}>
              {chevaux.map((cheval) => (
                <span key={cheval.cheval_id} className="compare-puce" style={{ borderColor: cheval.couleur }}>
                  <AvatarCheval nom={cheval.nom} taille={24} />
                  <span>{cheval.nom}</span>
                  <span className="compare-fleche" style={{ background: cheval.couleur }} aria-hidden="true" />
                  <Link href={lienSans(cheval.cheval_id)} className="compare-retirer" aria-label={`Retirer ${cheval.nom}`}>
                    ×
                  </Link>
                </span>
              ))}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <h2>Tableau comparatif</h2>
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table>
                <thead>
                  <tr>
                    <th>Statistique</th>
                    {chevaux.map((cheval) => (
                      <th key={cheval.cheval_id} className="num">
                        <span className="compare-entete" style={{ color: cheval.couleur }}>
                          {cheval.nom}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[
                    {
                      libelle: "Courses",
                      valeur: (profilCheval: ProfilCheval) => String(profilCheval.bilan.courses),
                    },
                    {
                      libelle: "Victoires",
                      valeur: (profilCheval: ProfilCheval) => String(profilCheval.bilan.victoires),
                    },
                    {
                      libelle: "Podiums",
                      valeur: (profilCheval: ProfilCheval) => String(profilCheval.bilan.podiums),
                    },
                    {
                      libelle: "Taux de victoire",
                      valeur: (profilCheval: ProfilCheval) =>
                        `${profilCheval.bilan.taux_victoire.toFixed(1).replace(".", ",")} %`,
                    },
                    {
                      libelle: "Taux de podium",
                      valeur: (profilCheval: ProfilCheval) =>
                        `${profilCheval.bilan.taux_podium.toFixed(1).replace(".", ",")} %`,
                    },
                    {
                      libelle: "Courses terminées",
                      valeur: (profilCheval: ProfilCheval) =>
                        profilCheval.regularite === null
                          ? "—"
                          : `${profilCheval.regularite.toFixed(1).replace(".", ",")} %`,
                    },
                    {
                      libelle: "Distance préférée",
                      valeur: (profilCheval: ProfilCheval) =>
                        profilCheval.distance_exacte ?? profilCheval.distance_favorite ?? "—",
                    },
                    {
                      libelle: "Dans les 5 premiers",
                      valeur: (profilCheval: ProfilCheval) => {
                        const valeur = profilCheval.taux_top5;
                        return valeur === null ? "—" : `${valeur.toFixed(1).replace(".", ",")} %`;
                      },
                    },
                    {
                      libelle: "Dernières courses",
                      valeur: (profilCheval: ProfilCheval) => formaterDernieres(profilCheval.dernieres),
                    },
                  ].map((ligne) => (
                    <tr key={ligne.libelle}>
                      <td>
                        <strong>{ligne.libelle}</strong>
                      </td>
                      {chevaux.map((cheval) => (
                        <td key={cheval.cheval_id} className="num">
                          {ligne.valeur(cheval.profil)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid cols-2" style={{ marginBottom: 18 }}>
            {chevaux.map((cheval) => (
              <div key={cheval.cheval_id} className="card">
                <h3 style={{ color: cheval.couleur }}>{cheval.nom}</h3>
                <p className="small muted" style={{ marginBottom: 8 }}>
                  Dix dernières courses, de la plus ancienne à la plus récente
                </p>
                <Evolution profilCheval={cheval.profil} couleur={cheval.couleur} />
                <p className="small muted" style={{ marginTop: 6 }}>
                  Plus la barre est haute, meilleure est la place. « D » = disqualifié.
                </p>

                <p className="small muted" style={{ marginBottom: 6 }}>
                  La barre indique la part de podiums, le chiffre les podiums sur le total de
                  courses.
                </p>
                <h3 style={{ marginTop: 16 }}>Par distance</h3>
                <Repartitions
                  lignes={cheval.profil.par_distance}
                  couleur={cheval.couleur}
                  libelle={(cle) => cle}
                />

                <h3 style={{ marginTop: 16 }}>Par hippodrome</h3>
                <Repartitions
                  lignes={cheval.profil.par_hippodrome}
                  couleur={cheval.couleur}
                  libelle={(cle) => cle}
                />

                <h3 style={{ marginTop: 16 }}>Par état du sol</h3>
                <Repartitions
                  lignes={cheval.profil.par_piste}
                  couleur={cheval.couleur}
                  libelle={libellePiste}
                />
                <p className="provenance" style={{ marginTop: 10 }}>
                  L&apos;état du sol est estimé à partir des pluies cumulées sur sept jours, pas
                  d&apos;une mesure officielle de pénétromètre.
                </p>
              </div>
            ))}
          </div>

          <div className="grid cols-2" style={{ marginBottom: 18 }}>
            {chevaux.map((cheval) => (
              <div key={cheval.cheval_id} className="card">
                <h3 style={{ color: cheval.couleur }}>Entourage · {cheval.nom}</h3>
                <div className="stack" style={{ marginTop: 8 }}>
                  <div className="compare-entourage">
                    <span className="small muted">Driver le plus fréquent</span>
                    <strong>{cheval.profil.driver_principal?.nom ?? "—"}</strong>
                    <span className="small muted">
                      {cheval.profil.driver_principal
                        ? `avec ce cheval : ${cheval.profil.driver_principal.victoires} victoire(s) en ${cheval.profil.driver_principal.courses}`
                        : "aucune donnée"}
                    </span>
                    <span className="small">
                      {(() => {
                        const nom = cheval.profil.driver_principal?.nom;
                        const stat = nom ? driverParNom.get(nom) : undefined;
                        if (!stat) return <span className="muted">sur 12 mois : pas de course mesurée</span>;
                        return (
                          <>
                            sur 12 mois : {stat.taux.toFixed(1).replace(".", ",")} % de victoires
                            sur {stat.courses} courses
                          </>
                        );
                      })()}
                    </span>
                  </div>
                  <div className="compare-entourage">
                    <span className="small muted">Entraîneur le plus fréquent</span>
                    <strong>{cheval.profil.entraineur_principal?.nom ?? "—"}</strong>
                    <span className="small muted">
                      {cheval.profil.entraineur_principal
                        ? `avec ce cheval : ${cheval.profil.entraineur_principal.victoires} victoire(s) en ${cheval.profil.entraineur_principal.courses}`
                        : "aucune donnée"}
                    </span>
                    <span className="small">
                      {(() => {
                        const nom = cheval.profil.entraineur_principal?.nom;
                        const stat = nom ? entraineurParNom.get(nom) : undefined;
                        if (!stat) return <span className="muted">sur 12 mois : pas de course mesurée</span>;
                        return (
                          <>
                            sur 12 mois : {stat.taux.toFixed(1).replace(".", ",")} % de victoires
                            sur {stat.courses} courses
                          </>
                        );
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginBottom: 18 }}>
            <h2>Analyse automatique</h2>
            <p className="small muted" style={{ marginTop: 4 }}>
              Phrases produites à partir des seules données ci-dessus. Aucune interprétation
              ajoutée, aucune donnée inventée.
            </p>
            <div className="grid cols-2" style={{ marginTop: 12 }}>
              {analyses.map((analyse) => (
                <div key={analyse.cheval_id}>
                  <h3 style={{ color: chevaux.find((c) => c.cheval_id === analyse.cheval_id)?.couleur }}>
                    {analyse.nom}
                  </h3>
                  <ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                    {analyse.phrases.map((phrase, index) => (
                      <li key={index} style={{ marginBottom: 4 }}>
                        {phrase}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}

      <div className="card">
        <h2>Ajouter un cheval</h2>
        <form method="get" action="/comparer" className="search-form" style={{ marginTop: 10 }}>
          <input type="hidden" name="ids" value={ids.join(",")} />
          <input
            type="search"
            name="q"
            placeholder="Nom du cheval…"
            defaultValue={recherche ?? ""}
            className="input"
          />
          <button type="submit" className="button">
            Chercher
          </button>
        </form>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Cheval</th>
                <th className="num">Courses</th>
                <th className="num">Victoires</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {suggestions.map((suggestion) => {
                const dejaLa = ids.includes(suggestion.id_cheval);
                const complet = ids.length >= MAX_CHEVAUX;
                return (
                  <tr key={suggestion.id_cheval}>
                    <td>
                      <span className="nom-avec-avatar">
                        <AvatarCheval nom={suggestion.nom} taille={24} />
                        {suggestion.nom}
                      </span>
                    </td>
                    <td className="num">{suggestion.departs}</td>
                    <td className="num">{suggestion.victoires}</td>
                    <td className="num">
                      {dejaLa ? (
                        <span className="badge accent">déjà comparé</span>
                      ) : complet ? (
                        <span className="small muted">5 maximum</span>
                      ) : (
                        <Link
                          className="button ghost"
                          href={lienComparer([...ids, suggestion.id_cheval])}
                        >
                          Ajouter
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {suggestions.length === 0 ? (
          <p className="small muted" style={{ marginTop: 10 }}>
            Aucun cheval ne correspond à cette recherche.
          </p>
        ) : null}
      </div>
    </div>
  );
}
