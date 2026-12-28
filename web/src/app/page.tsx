import Link from "next/link";

import {
  formatDistance,
  formatEuros,
  formatMeteo,
  formatSpecialite,
  formatTime,
} from "@/lib/format";
import { baseInfo, coursesForDate, latestDate, listDates, type CourseRow } from "@/lib/queries";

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

  const reunions = groupByReunion(courses);
  const totalCourses = courses.length;
  const totalPartants = courses.reduce((sum, course) => sum + (course.nb_declares_partants ?? 0), 0);

  return (
    <div className="shell">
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
