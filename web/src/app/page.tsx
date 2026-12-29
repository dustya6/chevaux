import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";
import { VerrouPremium } from "@/components/reserve";
import { utilisateurCourant } from "@/lib/auth";
import { estPremium } from "@/lib/premium";
import { MeteoIcon } from "@/components/pictos";

import {
  ageMinutes,
  formatAge,
  formatDistance,
  formatEuros,
  formatMeteo,
  formatMoment,
  formatOdds,
  formatProbability,
  formatSpecialite,
  formatTime,
  phraseEvaluation,
} from "@/lib/format";
import {
  baseInfo,
  coursesForDate,
  derniereEvaluationModele,
  fraicheurJour,
  latestDate,
  listDates,
  nextDateFrom,
  listHippodromes,
  podiumsDuJour,
  type CourseRow,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

const SEUIL_COTES_ANCIENNES = 180;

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

function EcartPodium({ cote, reference }: { cote: number | null; reference: number | null }) {
  if (cote === null || reference === null || reference <= 0) return null;
  const ecart = Math.round((100 * (cote - reference)) / reference);
  if (Math.abs(ecart) < 10) return null;
  return (
    <span className={`cote-ecart cote-ecart--podium ${ecart < 0 ? "baisse" : "hausse"}`}>
      {ecart < 0 ? "▼" : "▲"}
      {Math.abs(ecart)}
    </span>
  );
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
    const prochaine = (await nextDateFrom(day)) ?? (await latestDate());
    if (prochaine) {
      day = prochaine;
      courses = await coursesForDate(day);
      fallback = true;
    }
  }

  const premium = estPremium(await utilisateurCourant());

  const [podiums, evaluation, fraicheur, hippodromes] = await Promise.all([
    podiumsDuJour(day, 3),
    derniereEvaluationModele(),
    fraicheurJour(day),
    listHippodromes(),
  ]);
  const ageCotes = ageMinutes(fraicheur.dernier_ingest);
  const cotesAnciennes = ageCotes !== null && ageCotes >= SEUIL_COTES_ANCIENNES;
  const courses_avec_podium = [...new Set(podiums.map((ligne) => ligne.course_id))];
  const avec_cotes = podiums.some((ligne) => ligne.avec_cotes);
  const phrase = evaluation
    ? phraseEvaluation(
        evaluation.courses_evaluation,
        evaluation.log_loss_modele,
        evaluation.log_loss_marche,
        evaluation.log_loss_uniforme,
      )
    : null;
  const nonCalibre = evaluation ? !evaluation.calibre : false;

  const reunions = groupByReunion(courses);
  const libellesHippodromes = new Map(
    hippodromes.map((ligne) => [ligne.code, ligne.libelle_court]),
  );
  const nomHippodrome = (code: string | null | undefined): string =>
    code ? (libellesHippodromes.get(code) ?? code) : "";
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
          <p className="eyebrow">{fallback ? "Prochaine journée" : "Programme"}</p>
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
            {fraicheur.dernier_ingest
              ? ` · cotes récupérées le ${formatMoment(fraicheur.dernier_ingest)} (${formatAge(ageMinutes(fraicheur.dernier_ingest))})`
              : info.maj
                ? ` · base mise à jour le ${formatMoment(info.maj)}`
                : ""}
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
          {day > today()
            ? "Aucune course aujourd'hui : voici la prochaine journée au programme."
            : "Aucune course aujourd'hui ni à venir dans la base : affichage de la dernière journée collectée."}
        </div>
      ) : null}

      <div className="stats">
        <div className="stat">
          <div className="value">{totalCourses}</div>
          <div className="label">Courses</div>
        </div>
        <div className="stat">
          <div className="value">{totalPartants}</div>
          <div className="label">Partants</div>
        </div>
        <div className="stat">
          <div className="value">{reunions.length}</div>
          <div className="label">Réunions</div>
        </div>
        <div className="stat">
          <div className="value">{courses.filter((c) => c.arrivee_definitive).length}</div>
          <div className="label">Arrivées</div>
        </div>
      </div>

      {!premium ? (
        <VerrouPremium
          titre="Qui va gagner"
          description="Le classement des trois premiers de chaque course, calculé sur les cotes du marché puis confronté au modèle, avec l'évolution des cotes depuis l'ouverture des paris."
          points={[
            "Le trio probable de chaque course de la journée.",
            "L'évolution des cotes depuis l'ouverture des paris.",
            "La comparaison mesurée entre le marché et le modèle.",
          ]}
        />
      ) : podiums.length > 0 ? (
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="section-head">
            <h2>Qui va gagner</h2>
            <span className="badge">{courses_avec_podium.length} courses</span>
            {cotesAnciennes && avec_cotes ? (
              <span className="badge gold">cotes de {formatAge(ageCotes)}</span>
            ) : null}
          </div>
          <p className="small muted" style={{ marginTop: -4 }}>
            {avec_cotes
              ? "Les trois premiers de chaque course, classés par les cotes du marché. Sur les courses déjà courues, le favori des cotes gagne 3 fois sur 10, le favori du modèle 2 fois sur 10 : le classement suit donc les cotes, pas le modèle. Sous la cote, la flèche donne son évolution depuis l'ouverture des paris : ▼ le cheval est plus joué qu'au départ, ▲ il est délaissé."
              : "Aucune cote disponible pour cette journée : le classement utilise l'estimation du modèle, nettement moins fiable."}
          </p>
          {cotesAnciennes && avec_cotes ? (
            <div className="notice" style={{ margin: "10px 0" }}>
              Le marché a pu bouger depuis la dernière lecture des cotes, en particulier à
              l&apos;approche du départ : ce classement peut donc être périmé.
            </div>
          ) : null}
          {nonCalibre ? (
            <div className="notice" style={{ margin: "10px 0" }}>
              Modèle non calibré : avec l&apos;historique actuel ses probabilités ne sont pas
              fiables, le classement ci-dessous s&apos;appuie donc sur les cotes.
            </div>
          ) : null}
          <div className="podiums">
            {courses_avec_podium.map((courseId) => {
              const lignes = podiums.filter((ligne) => ligne.course_id === courseId);
              const premiere = lignes[0];
              return (
                <Link key={courseId} href={`/courses/${courseId}`} className="podium tap">
                  <div className="podium-titre">
                    <span className="podium-head">
                      <span className="course-time">{formatTime(premiere.heure_depart)}</span>
                      <span className="podium-nom-titre">
                        {nomHippodrome(premiere.hippodrome_code)}
                        <span className="small muted">
                          {" "}
                          · C{premiere.num_course} · {formatDistance(premiere.distance_m)}
                        </span>
                      </span>
                    </span>
                    <span className="chev" aria-hidden="true">
                      ›
                    </span>
                  </div>
                  <p className="small muted" style={{ marginBottom: 10 }}>
                    {premiere.libelle}
                  </p>
                  <ol className="podium-liste">
                    {lignes.map((ligne) => (
                      <li key={ligne.num_pmu} className="podium-ligne">
                        <span className="podium-rang">{ligne.rang_marche}</span>
                        <AvatarCheval nom={ligne.nom ?? String(ligne.num_pmu)} taille={26} />
                        <span className="podium-nom">
                          {ligne.num_pmu} {ligne.nom ?? "—"}
                        </span>
                        <span className="podium-barre">
                          <span
                            className="podium-barre-remplie"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round((ligne.proba_marche ?? ligne.probabilite) * 100),
                              )}%`,
                            }}
                          />
                        </span>
                        <span className="podium-chance">
                          {formatProbability(ligne.proba_marche ?? ligne.probabilite)}
                        </span>
                        <span className="podium-cote">
                          {formatOdds(ligne.cote)}
                          <EcartPodium cote={ligne.cote} reference={ligne.cote_reference} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </Link>
              );
            })}
          </div>
          {phrase ? (
            <p className="small muted" style={{ marginTop: 12 }}>
              {phrase}
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="section-head" style={{ marginTop: 26, marginBottom: 10 }}>
        <h2>Toutes les courses du jour</h2>
        <span className="badge">{reunions.length} réunions</span>
      </div>

      <div className="stack">
        {reunions.map((reunion) => {
          const first = reunion.courses[0];
          return (
            <section key={reunion.numReunion} className="card reunion">
              <div className="reunion-head">
                <span className="badge accent">R{reunion.numReunion}</span>
                <span className="name">{nomHippodrome(reunion.hippodrome)}</span>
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
                    <span className="chev" aria-hidden="true">
                      ›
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
