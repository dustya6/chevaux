import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";
import { BarresTaux, CourbePlaces } from "@/components/graphique";
import { VerrouPremium } from "@/components/reserve";
import { MeteoIcon, type Temps } from "@/components/pictos";
import { notFound } from "next/navigation";

import {
  formatDate,
  formatDeferre,
  formatDistance,
  formatOdds,
  formatReduction,
  formatSpecialite,
  formatTranche,
} from "@/lib/format";
import {
  chevalAffiniteMeteo,
  chevalById,
  chevalCourses,
  chevalPerformances,
  chevalStats,
  listHippodromes,
} from "@/lib/queries";
import { suisPremium } from "@/lib/premium";
import {
  serieDesDernieresCourses,
  ventilerParDistance,
  ventilerParHippodrome,
  type PartieTerminee,
} from "@/lib/ventilation";

export const dynamic = "force-dynamic";

function tempsDeLaTranche(tranche: string): Temps {
  if (tranche === "froid") return "neige";
  if (tranche === "chaud") return "soleil";
  return "nuage";
}

function decodeId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function taux(victoires: number, departs: number): string {
  if (departs === 0) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(
    (victoires / departs) * 100,
  )} %`;
}

export default async function ChevalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chevalId = decodeId(id);
  const cheval = await chevalById(chevalId);

  if (!cheval) {
    return (
      <div className="shell">
        <div className="page-head">
          <div>
            <p className="eyebrow">Introuvable</p>
            <h1>Ce cheval n&apos;est pas encore dans la base</h1>
          </div>
        </div>
        <div className="empty">
          <p>
            Aucune fiche pour « {chevalId} ». Il participera peut-être à une course non encore
            collectée.
          </p>
          <p>
            <Link href="/recherche" className="button ghost">
              Rechercher un cheval
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const [stats, courses, performances, affinite, hippodromes] = await Promise.all([
    chevalStats(chevalId),
    chevalCourses(chevalId),
    chevalPerformances(chevalId, cheval.nom),
    chevalAffiniteMeteo(chevalId, cheval.nom),
    listHippodromes(),
  ]);
  const premium = await suisPremium();
  const echantillonFaible = affinite.some((ligne) => ligne.courses < 10);

  const nomsHippodromes = new Map(hippodromes.map((ligne) => [ligne.code, ligne.libelle_court]));
  const nomHippodrome = (code: string | null) =>
    code === null ? "—" : (nomsHippodromes.get(code) ?? code);
  const partiesTerminees: PartieTerminee[] = courses
    .filter((course) => course.statut === "PARTANT" && course.arrivee_definitive)
    .map((course) => ({
      date_course: course.date_course,
      hippodrome: nomHippodrome(course.hippodrome_code),
      distance_m: course.distance_m,
      place: course.place,
    }));
  const serie = serieDesDernieresCourses(partiesTerminees, 10);
  const parDistance = ventilerParDistance(partiesTerminees);
  const parHippodrome = ventilerParHippodrome(partiesTerminees).slice(0, 8);

  return (
    <div className="shell">
      <div className="page-head">
        <div className="fiche-cheval-titre">
          <AvatarCheval nom={cheval.nom} taille={56} />
          <div>
            <p className="eyebrow">Fiche cheval</p>
            <div className="horse-title">
              <h1 style={{ margin: 0 }}>{cheval.nom}</h1>
              {cheval.sexe ? <span className="badge">{cheval.sexe}</span> : null}
              {cheval.race ? <span className="badge blue">{cheval.race}</span> : null}
            </div>
            <p className="muted small">
              {cheval.pere ? `Père : ${cheval.pere}` : "Père inconnu"} ·{" "}
              {cheval.mere ? `Mère : ${cheval.mere}` : "Mère inconnue"}
              {cheval.robe ? ` · Robe : ${cheval.robe.toLowerCase()}` : ""}
            </p>
          </div>
        </div>
      </div>

      {!premium ? (
        <VerrouPremium
          titre="Ses statistiques"
          description="Les chiffres de ce cheval : taux de victoire, courbe de ses dernières courses, rendement par distance et par hippodrome, affinité météo."
          points={[
            "Courses, victoires, podiums et taux de victoire.",
            "Courbe de ses dix dernières courses.",
            "Rendement par tranche de distance et par hippodrome.",
            "Affinité météo, tranche par tranche.",
          ]}
        />
      ) : (
        <>
      {stats.departs === 0 ? (
        <div className="notice" style={{ marginBottom: 20 }}>
          Ce cheval figure dans la base mais aucune de ses courses n&apos;a encore été collectée.
        </div>
      ) : (
        <div className="stats" style={{ marginBottom: 22 }}>
          <div className="stat">
            <div className="value">{stats.departs}</div>
            <div className="label">Courses</div>
          </div>
          <div className="stat">
            <div className="value">{stats.victoires}</div>
            <div className="label">Victoires</div>
          </div>
          <div className="stat">
            <div className="value">{stats.podium}</div>
            <div className="label">Podiums</div>
          </div>
          <div className="stat">
            <div className="value">{taux(stats.victoires, stats.departs)}</div>
            <div className="label">Taux de victoire</div>
          </div>
          <div className="stat">
            <div className="value small mono" style={{ fontSize: 15 }}>
              {stats.depuis ? formatDate(stats.depuis) : "—"}
            </div>
            <div className="label">Première course collectée</div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Évolution sur ses dernières courses</h2>
        {serie.length < 2 ? (
          <p className="muted small">
            Il faut au moins deux courses terminées pour tracer une évolution. Cette fiche
            s&apos;enrichira à mesure que les arrivées seront publiées.
          </p>
        ) : (
          <>
            <p className="muted small">
              Place obtenue à chacune de ses {serie.length} dernières courses, de la plus ancienne à
              gauche à la plus récente à droite. Plus le point est haut, meilleure est la place.
            </p>
            <CourbePlaces points={serie} />
            <p className="provenance">
              Seules les courses dont l&apos;arrivée est officielle sont représentées. Un cheval
              disqualifié, arrêté ou distancé apparaît sur la ligne « NC ».
            </p>
          </>
        )}
      </div>

      <div className="grid cols-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2>Ses distances</h2>
          {parDistance.length === 0 ? (
            <p className="muted small">Aucune course terminée à ventiler pour l&apos;instant.</p>
          ) : (
            <>
              <p className="muted small">Taux de victoire par tranche de 500 mètres.</p>
              <BarresTaux lignes={parDistance} />
            </>
          )}
        </div>
        <div className="card">
          <h2>Ses hippodromes</h2>
          {parHippodrome.length === 0 ? (
            <p className="muted small">Aucune course terminée à ventiler pour l&apos;instant.</p>
          ) : (
            <>
              <p className="muted small">
                Les huit hippodromes où il a le mieux réussi, avec le nombre de courses courues.
              </p>
              <BarresTaux lignes={parHippodrome} />
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Affinité météo</h2>
        {affinite.length === 0 ? (
          <p className="muted small">
            Aucune course de ce cheval n&apos;a encore été croisée avec une météo d&apos;archive.
          </p>
        ) : (
          <>
            <p className="muted small">
              Taux de victoire selon la température moyenne du jour, relevée par l&apos;archive
              météo au point géocodé de l&apos;hippodrome.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Température</th>
                    <th className="num">Courses</th>
                    <th className="num">Victoires</th>
                    <th className="num">Podiums</th>
                    <th className="num">Non classés</th>
                    <th className="num">Taux</th>
                  </tr>
                </thead>
                <tbody>
                  {affinite.map((ligne) => (
                    <tr key={ligne.tranche}>
                      <td>
                        <span className="tranche-icone">
                          <MeteoIcon
                            temps={tempsDeLaTranche(ligne.tranche)}
                            taille={20}
                            className="meteo-icone"
                          />
                          {formatTranche(ligne.tranche)}
                        </span>
                      </td>
                      <td className="num">{ligne.courses}</td>
                      <td className="num">{ligne.victoires}</td>
                      <td className="num">{ligne.places}</td>
                      <td className="num">{ligne.non_classes}</td>
                      <td className="num">
                        {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(
                          ligne.taux,
                        )}{" "}
                        %
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {echantillonFaible ? (
          <div className="notice" style={{ marginTop: 14 }}>
            Au moins une tranche compte moins de dix courses : ces chiffres ne permettent pas de
            conclure. Ils deviendront exploitables avec davantage d&apos;historique.
          </div>
        ) : null}
        <p className="provenance">
          La température utilisée est celle de l&apos;archive météo uniquement, pour que toutes les
          tranches soient mesurées de la même façon. Les courses où le cheval n&apos;a pas été
          classé comptent dans les courses, pas dans les victoires.
        </p>
      </div>

        </>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Ses courses</h2>
        {courses.length === 0 ? (
          <p className="muted small">Aucune course collectée pour ce cheval.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Hippodrome</th>
                  <th>Course</th>
                  <th className="num">Distance</th>
                  <th>Driver</th>
                  <th>Déferrage</th>
                  <th className="num">Cote</th>
                  <th className="num">Réd. km</th>
                  <th className="num">Place</th>
                </tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={`${course.course_id}-${course.date_course}`}>
                    <td className="mono small">{formatDate(course.date_course)}</td>
                    <td className="small">{nomHippodrome(course.hippodrome_code)}</td>
                    <td>
                      <Link href={`/courses/${course.course_id}`}>
                        <span className="small">{course.libelle}</span>
                        <br />
                        <span className="small muted">{formatSpecialite(course.specialite)}</span>
                      </Link>
                    </td>
                    <td className="num">{formatDistance(course.distance_m)}</td>
                    <td className="small">{course.driver ?? "—"}</td>
                    <td className="small">{formatDeferre(course.deferre)}</td>
                    <td className="num">{formatOdds(course.cote_direct)}</td>
                    <td className="num">{formatReduction(course.reduction_km_ms)}</td>
                    <td className="num">
                      {course.place !== null ? (
                        <span
                          className={`place-chip${course.place === 1 ? " p1" : course.place === 2 ? " p2" : course.place === 3 ? " p3" : ""}`}
                        >
                          {course.place}
                        </span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="provenance">
          Ces lignes proviennent des courses collectées localement : arrivée officielle et réduction
          kilométrique du programme PMU.
        </p>
      </div>

      <div className="card">
        <h2>Historique détaillé (source PMU)</h2>
        {performances.length === 0 ? (
          <p className="muted small">
            L&apos;historique détaillé n&apos;a pas encore été collecté pour ce cheval.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Hippodrome</th>
                  <th>Prix</th>
                  <th className="num">Distance</th>
                  <th className="num">Réd. km</th>
                  <th className="num">Place</th>
                </tr>
              </thead>
              <tbody>
                {performances.map((perf, index) => (
                  <tr key={`${perf.date_course}-${index}`}>
                    <td className="mono small">{formatDate(perf.date_course)}</td>
                    <td className="small">{perf.hippodrome ?? "—"}</td>
                    <td className="small">{perf.nom_prix ?? "—"}</td>
                    <td className="num">{formatDistance(perf.distance_m)}</td>
                    <td className="num">{formatReduction(perf.reduction_km_ms)}</td>
                    <td className="num">
                      {perf.place !== null ? (
                        <span
                          className={`place-chip${perf.place === 1 ? " p1" : perf.place === 2 ? " p2" : perf.place === 3 ? " p3" : ""}`}
                        >
                          {perf.place}
                        </span>
                      ) : (
                        <span className="badge red">{perf.statut_arrivee ?? "—"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="provenance">
          Historique élargi fourni par le PMU, incluant des courses plus anciennes que notre
          collecte. Un cheval disqualifié apparaît sans place.
        </p>
      </div>
    </div>
  );
}
