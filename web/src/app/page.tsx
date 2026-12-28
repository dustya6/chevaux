import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";
import { SEUIL_VALEUR } from "@/lib/pronostic";
import { MeteoIcon } from "@/components/pictos";

import {
  formatDistance,
  formatEuros,
  formatMeteo,
  formatOdds,
  formatProbability,
  formatSpecialite,
  formatTime,
  formatValeur,
  phraseEvaluation,
} from "@/lib/format";
import {
  baseInfo,
  coursesForDate,
  derniereEvaluationModele,
  latestDate,
  listDates,
  meilleursPronostics,
  valeursDuJour,
  type CourseRow,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

type ReunionGroup = {
  numReunion: number;
  hippodrome: string;
  courses: CourseRow[];
};

function groupByReunion(courses: CourseRow[]): ReunionGroup[] {
  const groups = new Map<number, ReunionGroup>();
  for (const course of courses) {
    const existing = groups.get(course.num_reunion);
    if (existing) {
      existing.courses.push(course);
      continue;
    }
    groups.set(course.num_reunion, {
      numReunion: course.num_reunion,
      hippodrome: course.hippodrome_code ?? "Hippodrome inconnu",
      courses: [course],
    });
  }
  return [...groups.values()].sort((a, b) => a.numReunion - b.numReunion);
}

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

function Arrivee({ ordre }: { ordre: number[][] }) {
  return (
    <span className="arrivee">
      {ordre.slice(0, 5).map((group, index) => (
        <span key={index} className={`place-chip${index === 0 ? " p1" : index === 1 ? " p2" : index === 2 ? " p3" : ""}`}>
          {group.join("-")}
        </span>
      ))}
    </span>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const dates = await listDates();
  const info = await baseInfo();

  if (dates.length === 0) {
    return (
      <div className="shell">
        <div className="page-head">
          <div>
            <p className="eyebrow">Aucune donnée</p>
            <h1>La base est vide</h1>
          </div>
        </div>
        <div className="empty">
          <p>
            Lancez une collecte pour alimenter la plateforme, puis rechargez cette page.
          </p>
          <pre className="mono small" style={{ textAlign: "left", display: "inline-block" }}>
            hippo ingest-day --date {today()}
          </pre>
        </div>
      </div>
    );
  }

  const requested = params.date ?? today();
  let day = requested;
  let courses = await coursesForDate(day);
  let fallback = false;

  if (courses.length === 0 && !params.date) {
    const latest = await latestDate();
    if (latest) {
      day = latest;
      courses = await coursesForDate(day);
      fallback = true;
    }
  }

  const [favoris, ecarts, evaluation] = await Promise.all([
    meilleursPronostics(day),
    valeursDuJour(day, SEUIL_VALEUR),
    derniereEvaluationModele(),
  ]);
  const phrase = evaluation
    ? phraseEvaluation(
        evaluation.courses_evaluation,
        evaluation.log_loss_modele,
        evaluation.log_loss_marche,
        evaluation.log_loss_uniforme,
      )
    : null;
  const nonCalibre = favoris.length > 0 && favoris.every((ligne) => !ligne.calibre);

  const reunions = groupByReunion(courses);
  const totalCourses = courses.length;
  const totalPartants = courses.reduce((sum, course) => sum + (course.nb_declares_partants ?? 0), 0);

  return (
    <div className="shell">
      <section className="photo-bandeau">
        <img
          src="/photos/trot-attele.webp"
          alt="Trot attelé sur la piste mouillée de l'hippodrome, tribunes pleines sous la pluie"
          width={1600}
          height={667}
          decoding="async"
        />
        <span className="photo-credit">
          Photo : Lars Jakobsson / Kanal 75 ·{" "}
          <a href="https://creativecommons.org/licenses/by/3.0" target="_blank" rel="noreferrer">
            CC BY 3.0
          </a>
          , recadrée ·{" "}
          <a
            href="https://commons.wikimedia.org/wiki/File:Prix_d%27Am%C3%A9rique_2014_001.jpg"
            target="_blank"
            rel="noreferrer"
          >
            Commons
          </a>
        </span>
      </section>

      <div className="page-head">
        <div>
          <p className="eyebrow">{fallback ? "Dernière journée collectée" : "Programme"}</p>
          <h1>
            {totalCourses > 0
              ? `${totalCourses} courses le ${new Intl.DateTimeFormat("fr-FR", {
                  timeZone: "UTC",
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                }).format(new Date(`${day}T12:00:00Z`))}`
              : "Aucune course collectée ce jour"}
          </h1>
          <p className="muted small">
            {reunions.length} réunion{reunions.length > 1 ? "s" : ""} · {totalPartants} partants
            {info.maj ? ` · base mise à jour le ${info.maj}` : ""}
          </p>
        </div>
        <form method="get" className="search-form" style={{ margin: 0 }}>
          <select name="date" defaultValue={day} className="input" style={{ minWidth: 190 }}>
            {dates.map((value) => (
              <option key={value} value={value}>
                {new Intl.DateTimeFormat("fr-FR", {
                  timeZone: "UTC",
                  weekday: "short",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }).format(new Date(`${value}T12:00:00Z`))}
              </option>
            ))}
          </select>
          <button type="submit" className="button ghost">
            Afficher
          </button>
        </form>
      </div>

      {fallback ? (
        <div className="notice" style={{ marginBottom: 20 }}>
          Aucune course collectée pour aujourd&apos;hui. Affichage de la dernière journée disponible.
        </div>
      ) : null}

      {favoris.length > 0 ? (
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="section-head">
            <h2>Pronostics du jour</h2>
            <span className="badge">{favoris.length} courses analysées</span>
          </div>
          {nonCalibre ? (
            <div className="notice" style={{ margin: "10px 0 14px" }}>
              Modèle non calibré : l&apos;historique collecté est encore trop court. Les
              probabilités sont indicatives et ne constituent pas une estimation fiable.
            </div>
          ) : null}
          {phrase ? (
            <p className="small muted" style={{ margin: "8px 0 10px" }}>
              {phrase}
            </p>
          ) : null}
          <div>
            {favoris.map((ligne) => (
              <Link key={ligne.course_id} href={`/courses/${ligne.course_id}`} className="course-link">
                <span className="course-time">{formatTime(ligne.heure_depart)}</span>
                <span className="nom-avec-avatar">
                  <AvatarCheval nom={ligne.nom ?? String(ligne.num_pmu)} taille={32} />
                  <span>
                    <span className="course-name">
                      C{ligne.num_course} · {ligne.libelle}
                    </span>
                    <br />
                    <span className="small muted">
                      Favori : {ligne.num_pmu} {ligne.nom ?? "—"} · {ligne.driver ?? "—"} · cote{" "}
                      {formatOdds(ligne.cote)}
                    </span>
                  </span>
                </span>
                <span className="course-meta">
                  <span className="badge blue">{formatProbability(ligne.probabilite)}</span>
                  {ligne.valeur !== null && ligne.valeur >= SEUIL_VALEUR ? (
                    <span className="badge">{formatValeur(ligne.valeur)}</span>
                  ) : null}
                </span>
              </Link>
            ))}
          </div>
          {ecarts.length > 0 ? (
            <>
              <h3 style={{ marginTop: 18 }}>Désaccords avec le marché</h3>
              <p className="small muted" style={{ marginTop: -6 }}>
                Chevaux dont la probabilité du modèle dépasse nettement celle des cotes. Mesuré sur
                les courses écoulées : dans ces situations le modèle annonce en moyenne près du
                double de la fréquence réelle de victoire. C&apos;est le signe qu&apos;il est trop
                optimiste là où il contredit le marché. À lire comme une curiosité, pas comme une
                sélection.
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th className="num">N°</th>
                      <th>Cheval</th>
                      <th className="num">Modèle</th>
                      <th className="num">Marché</th>
                      <th className="num">Écart</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ecarts.map((ligne) => (
                      <tr key={`${ligne.course_id}-${ligne.num_pmu}`}>
                        <td>
                          <Link href={`/courses/${ligne.course_id}`}>
                            C{ligne.num_course} · {formatTime(ligne.heure_depart)}
                          </Link>
                        </td>
                        <td className="num">{ligne.num_pmu}</td>
                        <td>
                          <span className="nom-avec-avatar">
                            <AvatarCheval nom={ligne.nom ?? String(ligne.num_pmu)} taille={24} />
                            <span>{ligne.nom ?? "—"}</span>
                          </span>
                        </td>
                        <td className="num">{formatProbability(ligne.probabilite)}</td>
                        <td className="num">{formatProbability(ligne.proba_marche)}</td>
                        <td className="num">
                          <span className="badge">{formatValeur(ligne.valeur)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      <div className="stack">
        {reunions.map((reunion) => {
          const first = reunion.courses[0];
          return (
            <section key={reunion.numReunion} className="card reunion">
              <div className="reunion-head">
                <span className="badge accent">R{reunion.numReunion}</span>
                <span className="name">{reunion.hippodrome}</span>
                <span className="meta">{first.nature === "NOCTURNE" ? "Nocturne" : ""}</span>
                <span className="meteo">
                  <MeteoIcon
                    nebulosite={first.meteo_nebulosite}
                    taille={22}
                    className="meteo-icone"
                  />
                  <strong>{first.meteo_temperature_c ?? "—"} °C</strong>
                  {formatMeteo(null, first.meteo_vent_kmh, first.meteo_direction_vent, first.meteo_nebulosite)}
                </span>
              </div>
              <div>
                {reunion.courses.map((course) => (
                  <Link key={course.id} href={`/courses/${course.id}`} className="course-link">
                    <span className="course-time">{formatTime(course.heure_depart)}</span>
                    <span>
                      <span className="course-name">
                        C{course.num_course} · {course.libelle}
                      </span>
                      <br />
                      <span className="small muted">
                        {formatSpecialite(course.specialite)} · {formatDistance(course.distance_m)} ·{" "}
                        {formatEuros(course.allocation_eur)} · {course.nb_declares_partants ?? "?"} partants
                      </span>
                    </span>
                    <span className="course-meta">
                      {course.arrivee_definitive && course.ordre_arrivee ? (
                        <Arrivee ordre={course.ordre_arrivee} />
                      ) : (
                        <span className="badge">À venir</span>
                      )}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
