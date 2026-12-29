import Link from "next/link";

import { AvatarCheval } from "@/components/avatar-cheval";

import { formatDistance, formatSpecialite, formatStatutCourse, formatTime } from "@/lib/format";
import {
  coursesFiltrees,
  listHippodromes,
  nextDateFrom,
  type CourseRow,
  type Famille,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

function familleDemandee(valeur: string | undefined): Famille | null {
  if (valeur === "trot" || valeur === "galop") return valeur;
  return null;
}

function Arrivee({ course }: { course: CourseRow }) {
  if (!course.arrivee_definitive || !course.ordre_arrivee) {
    const ton = course.statut === "ROUGE_AUX_PARTANTS" ? "gold" : course.statut === "PROGRAMMEE" ? "" : "blue";
    return <span className={ton ? `badge ${ton}` : "badge"}>{formatStatutCourse(course.statut)}</span>;
  }
  return (
    <span className="arrivee">
      {course.ordre_arrivee.slice(0, 4).map((groupe, index) => (
        <span key={index} className={`place-chip${index === 0 ? " p1" : index === 2 ? " p3" : ""}`}>
          {groupe.join("-")}
        </span>
      ))}
    </span>
  );
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; famille?: string; hippodrome?: string }>;
}) {
  const params = await searchParams;
  const dateChoisie = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;
  const famille = familleDemandee(params.famille);
  const hippodrome = params.hippodrome && params.hippodrome.length > 0 ? params.hippodrome : null;
  const jour = dateChoisie ?? today();
  const [hippodromes, premieres] = await Promise.all([
    listHippodromes(),
    coursesFiltrees({ date: jour, famille, hippodrome, limite: 300 }),
  ]);

  let courses = premieres;
  let replie = false;
  if (courses.length === 0 && dateChoisie === null) {
    const prochaine = await nextDateFrom(jour);
    if (prochaine) {
      courses = await coursesFiltrees({ date: prochaine, famille, hippodrome, limite: 300 });
      replie = courses.length > 0;
    }
  }

  const affichees = courses;
  const totalPartants = affichees.reduce(
    (somme, course) => somme + (course.nb_declares_partants ?? 0),
    0,
  );
  const terminees = affichees.filter((course) => course.arrivee_definitive).length;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Courses</p>
          <h1>Le programme et les résultats</h1>
          <p className="muted small">
            {affichees.length} course{affichees.length > 1 ? "s" : ""} · {totalPartants} partants ·{" "}
            {terminees} avec arrivée officielle
            {replie ? " · aucune course ce jour, voici la prochaine journée" : ""}
          </p>
        </div>
      </div>

      <form method="get" className="card" style={{ marginBottom: 20 }}>
        <div className="filtres">
          <label className="champ">
            <span className="champ-label">Date</span>
            <input
              type="date"
              name="date"
              defaultValue={dateChoisie ?? jour}
              className="input"
            />
          </label>
          <label className="champ">
            <span className="champ-label">Discipline</span>
            <select name="famille" defaultValue={famille ?? ""} className="input">
              <option value="">Toutes</option>
              <option value="trot">Trot</option>
              <option value="galop">Galop</option>
            </select>
          </label>
          <label className="champ">
            <span className="champ-label">Hippodrome</span>
            <select name="hippodrome" defaultValue={hippodrome ?? ""} className="input">
              <option value="">Tous</option>
              {hippodromes.map((ligne) => (
                <option key={ligne.code} value={ligne.code}>
                  {ligne.libelle}
                </option>
              ))}
            </select>
          </label>
          <div className="champ champ-actions">
            <button type="submit" className="button">
              Afficher
            </button>
            <Link href="/courses" className="button ghost">
              Réinitialiser
            </Link>
          </div>
        </div>
      </form>

      {affichees.length === 0 ? (
        <div className="empty">
          <p>Aucune course ne correspond à ces filtres.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Heure</th>
                  <th>Hippodrome</th>
                  <th>Course</th>
                  <th>Discipline</th>
                  <th className="num">Distance</th>
                  <th className="num">Partants</th>
                  <th>Arrivée</th>
                  <th aria-hidden="true"></th>
                </tr>
              </thead>
              <tbody>
                {affichees.map((course) => (
                  <tr key={course.id} className="ligne-lien">
                    <td className="nowrap small">
                      {new Intl.DateTimeFormat("fr-FR", {
                        timeZone: "UTC",
                        day: "2-digit",
                        month: "2-digit",
                      }).format(new Date(`${course.date_course}T12:00:00Z`))}
                    </td>
                    <td className="num">{formatTime(course.heure_depart)}</td>
                    <td>
                      <span className="nom-avec-avatar">
                        <AvatarCheval nom={course.hippodrome_code ?? course.libelle} taille={22} />
                        {course.hippodrome_code ?? "—"}
                      </span>
                    </td>
                    <td>
                      <Link href={`/courses/${course.id}`} className="etiree">
                        {course.num_course ? `C${course.num_course} · ` : ""}
                        {course.libelle}
                      </Link>
                    </td>
                    <td className="small">{formatSpecialite(course.specialite)}</td>
                    <td className="num">{formatDistance(course.distance_m)}</td>
                    <td className="num">{course.nb_declares_partants ?? "—"}</td>
                    <td>
                      <Arrivee course={course} />
                    </td>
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
