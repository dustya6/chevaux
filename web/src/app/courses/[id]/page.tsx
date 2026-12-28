import Link from "next/link";
import { notFound } from "next/navigation";

import {
  formatCelsius,
  formatDate,
  formatDeferre,
  formatDistance,
  formatEuros,
  formatHumidite,
  formatMeteo,
  formatMm,
  formatOdds,
  formatReduction,
  formatSpecialite,
  formatTime,
} from "@/lib/format";
import { courseById, courseMeteo, partantsForCourse } from "@/lib/queries";

export const dynamic = "force-dynamic";

function PlaceCell({ place, statut }: { place: number | null; statut: string | null }) {
  if (place !== null) {
    const tone = place === 1 ? " p1" : place === 2 ? " p2" : place === 3 ? " p3" : "";
    return <span className={`place-chip${tone}`}>{place}</span>;
  }
  if (statut && statut !== "PARTANT") {
    return <span className="badge red">{statut}</span>;
  }
  return <span className="muted">—</span>;
}

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const courseId = Number.parseInt(id, 10);
  if (Number.isNaN(courseId)) notFound();

  const course = await courseById(courseId);
  if (!course) notFound();

  const [partants, meteo] = await Promise.all([
    partantsForCourse(courseId),
    courseMeteo(courseId),
  ]);
  const partantsReels = partants.filter((partant) => partant.statut === "PARTANT");

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="breadcrumb">
            <Link href={`/?date=${course.date_course}`}>{formatDate(course.date_course)}</Link>
            {" · "}R{course.num_reunion} {course.hippodrome_code}
          </p>
          <h1>
            C{course.num_course} · {course.libelle}
          </h1>
          <div className="pill-row small muted">
            <span>{formatSpecialite(course.specialite)}</span>
            <span>·</span>
            <span>{formatDistance(course.distance_m)}</span>
            <span>·</span>
            <span>{formatEuros(course.allocation_eur)}</span>
            <span>·</span>
            <span>Départ {formatTime(course.heure_depart)}</span>
            <span>·</span>
            <span>{partantsReels.length} partants</span>
          </div>
        </div>
        <span className="meteo">
          <strong>{course.meteo_temperature_c ?? "—"} °C</strong>
          {formatMeteo(null, course.meteo_vent_kmh, course.meteo_direction_vent, course.meteo_nebulosite)}
        </span>
      </div>

      {course.arrivee_definitive && course.ordre_arrivee ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Arrivée officielle</h3>
          <div className="arrivee">
            {course.ordre_arrivee.map((group, index) => (
              <span
                key={index}
                className={`place-chip${index === 0 ? " p1" : index === 1 ? " p2" : index === 2 ? " p3" : ""}`}
              >
                {group.join("-")}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {meteo && (meteo.temperature_c !== null || meteo.precipitations_7j_mm !== null) ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Météo et état du sol</h3>
          <div className="stats">
            <div className="stat">
              <div className="value">{formatCelsius(meteo.temperature_c)}</div>
              <div className="label">
                Température {meteo.temperature_source === "pmu" ? "PMU" : "archive"}
              </div>
            </div>
            <div className="stat">
              <div className="value">
                {formatCelsius(meteo.temperature_min_c)} / {formatCelsius(meteo.temperature_max_c)}
              </div>
              <div className="label">Min / max du jour</div>
            </div>
            <div className="stat">
              <div className="value">{formatMm(meteo.precipitations_jour_mm)}</div>
              <div className="label">Pluie du jour</div>
            </div>
            <div className="stat">
              <div className="value">{formatMm(meteo.precipitations_7j_mm)}</div>
              <div className="label">Pluie sur 7 jours</div>
            </div>
            <div className="stat">
              <div className="value">{formatHumidite(meteo.humidite)}</div>
              <div className="label">Sol estimé</div>
            </div>
          </div>
          <p className="provenance">
            Température de la réunion fournie par le PMU le jour de la course. Pluviométrie et
            températures min/max issues de l&apos;archive météo Open-Meteo au point géocodé de
            l&apos;hippodrome. L&apos;état du sol est une estimation à partir de la pluie cumulée
            des sept jours précédents, pas une mesure officielle de pénétromètre.
          </p>
        </div>
      ) : null}

      <div className="card">
        <h2>Partants</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="num">N°</th>
                <th>Cheval</th>
                <th className="num">Âge</th>
                <th>Driver / jockey</th>
                <th>Entraîneur</th>
                <th>Musique</th>
                <th>Déferrage</th>
                <th className="num">Cote</th>
                <th className="num">Réd. km</th>
                <th className="num">Place</th>
              </tr>
            </thead>
            <tbody>
              {partants.map((partant) => (
                <tr key={partant.num_pmu}>
                  <td className="num">{partant.num_pmu}</td>
                  <td>
                    {partant.cheval_id ? (
                      <Link href={`/chevaux/${encodeURIComponent(partant.cheval_id)}`}>
                        {partant.nom}
                      </Link>
                    ) : (
                      partant.nom
                    )}
                    <div className="small muted mono">{partant.race ?? ""}</div>
                  </td>
                  <td className="num">{partant.age ?? "—"}</td>
                  <td>{partant.driver ?? "—"}</td>
                  <td>{partant.entraineur ?? "—"}</td>
                  <td className="mono small">{partant.musique ?? "—"}</td>
                  <td className="small">{formatDeferre(partant.deferre)}</td>
                  <td className="num">{formatOdds(partant.cote_direct)}</td>
                  <td className="num">{formatReduction(partant.reduction_km_ms)}</td>
                  <td className="num">
                    <PlaceCell place={partant.place} statut={partant.statut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {course.conditions ? (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Conditions de la course</h3>
          <p className="conditions">{course.conditions}</p>
        </div>
      ) : null}

      <p className="provenance">
        Programme et partants issus de l&apos;API PMU TurfInfo (source officielle du programme des
        courses françaises). Météo communiquée par le PMU pour cet hippodrome.
      </p>
    </div>
  );
}
