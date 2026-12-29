import Link from "next/link";
import { notFound } from "next/navigation";

import { AvatarCheval } from "@/components/avatar-cheval";
import { DossierCourse, DossierVerrouille } from "@/components/dossier-course";
import { VerrouPremium } from "@/components/reserve";
import { utilisateurCourant } from "@/lib/auth";
import { construireDossier, regrouperParCheval } from "@/lib/dossier";
import { PHOTOS_HIPPODROMES } from "@/lib/hippodromes-photos";
import { aujourdhuiParis, deciderDossier, estPremium, libelleMotif } from "@/lib/premium";
import { resumerMusique } from "@/lib/musique";
import { FerACheval, MeteoIcon } from "@/components/pictos";

import {
  ageMinutes,
  formatAge,
  formatCelsius,
  formatDate,
  formatDeferre,
  formatDistance,
  formatEuros,
  formatHumidite,
  formatMeteo,
  formatMm,
  formatMoment,
  formatOdds,
  formatProbability,
  formatReduction,
  formatSpecialite,
  formatTime,
  phraseEvaluation,
} from "@/lib/format";
import {
  courseById,
  courseMeteo,
  coursesVitrines,
  derniereEvaluationModele,
  partantsForCourse,
  ferrageDesPartants,
  hippodromeParCode,
  mouvementsCotes,
  pronosticsForCourse,
  sortiesDesPartants,
} from "@/lib/queries";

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

function EcartCote({ cote, reference }: { cote: number | null; reference: number | null }) {
  if (cote === null || reference === null || reference <= 0) return null;
  const ecart = Math.round((100 * (cote - reference)) / reference);
  if (Math.abs(ecart) < 5) return null;
  const baisse = ecart < 0;
  return (
    <span
      className={`cote-ecart ${baisse ? "baisse" : "hausse"}`}
      title={
        baisse
          ? `Cote de référence ${formatOdds(reference)} : le cheval est plus joué qu'à l'ouverture`
          : `Cote de référence ${formatOdds(reference)} : le cheval est moins joué qu'à l'ouverture`
      }
    >
      {baisse ? "▼" : "▲"} {Math.abs(ecart)} %
    </span>
  );
}

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const courseId = Number.parseInt(id, 10);
  if (Number.isNaN(courseId)) notFound();

  const course = await courseById(courseId);
  if (!course) notFound();

  const [partants, meteo, pronostics, evaluation, ferrages, nomHippodrome] = await Promise.all([
    partantsForCourse(courseId),
    courseMeteo(courseId),
    pronosticsForCourse(courseId),
    derniereEvaluationModele(),
    ferrageDesPartants(courseId),
    course.hippodrome_code ? hippodromeParCode(course.hippodrome_code) : Promise.resolve(null),
  ]);
  const utilisateur = await utilisateurCourant();
  const premium = estPremium(utilisateur);
  const vitrines = await coursesVitrines(aujourdhuiParis());
  const acces = deciderDossier(
    {
      id: course.id,
      date_course: course.date_course,
      arrivee_definitive: course.arrivee_definitive,
    },
    utilisateur,
    vitrines,
  );
  const dossier = acces.ouvert
    ? construireDossier(
        partants
          .filter((partant) => partant.statut === "PARTANT")
          .map((partant) => ({
            num_pmu: partant.num_pmu,
            nom: partant.nom,
            cheval_id: partant.cheval_id,
            driver: partant.driver,
            cote_direct: partant.cote_direct,
            deferre: partant.deferre,
          })),
        regrouperParCheval(await sortiesDesPartants(courseId)),
        { distance_m: course.distance_m, hippodrome_code: course.hippodrome_code },
      )
    : [];
  const mouvements = acces.ouvert ? await mouvementsCotes(courseId) : [];

  const podium = [...pronostics]
    .sort(
      (a, b) =>
        (b.proba_marche ?? b.probabilite) - (a.proba_marche ?? a.probabilite),
    )
    .slice(0, 3);
  const phrase = evaluation
    ? phraseEvaluation(
        evaluation.courses_evaluation,
        evaluation.log_loss_modele,
        evaluation.log_loss_marche,
        evaluation.log_loss_uniforme,
      )
    : null;
  const partantsReels = partants.filter((partant) => partant.statut === "PARTANT");
  const ferrageParNumero = new Map(
    ferrages.map((ligne) => [ligne.num_pmu, { courses: ligne.courses, victoires: ligne.victoires }]),
  );
  const reductions = partantsReels
    .map((partant) => partant.reduction_km_ms)
    .filter((valeur): valeur is number => valeur !== null)
    .sort((a, b) => a - b);
  const rangReduction = (valeur: number | null): number | null => {
    if (valeur === null) return null;
    const index = reductions.indexOf(valeur);
    return index === -1 ? null : index + 1;
  };
  const photo = course.hippodrome_code ? PHOTOS_HIPPODROMES[course.hippodrome_code] : undefined;
  const nomParNumero = new Map(partants.map((partant) => [partant.num_pmu, partant.nom]));
  const podiumArrivee = (course.ordre_arrivee ?? [])
    .slice(0, 3)
    .map((groupe, index) => ({
      rang: index + 1,
      numeros: groupe,
      nom: groupe.map((numero) => nomParNumero.get(numero) ?? `n°${numero}`).join(" / "),
    }));

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="breadcrumb">
            <Link href={`/?date=${course.date_course}`}>{formatDate(course.date_course)}</Link>
            {" · "}R{course.num_reunion} {nomHippodrome ?? course.hippodrome_code ?? ""}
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
          <MeteoIcon
            nebulosite={course.meteo_nebulosite}
            precipitations={meteo?.precipitations_jour_mm ?? null}
            taille={24}
            className="meteo-icone"
          />
          <strong>{course.meteo_temperature_c ?? "—"} °C</strong>
          {formatMeteo(null, course.meteo_vent_kmh, course.meteo_direction_vent, course.meteo_nebulosite)}
        </span>
      </div>

      {photo ? (
        <section className="photo-bandeau photo-bandeau--bande">
          <img
            src={photo.fichier}
            alt={photo.alt}
            width={1200}
            height={500}
            loading="lazy"
            decoding="async"
          />
          <span className="photo-credit">
            Photo : {photo.auteur} ·{" "}
            {photo.licenceUrl ? (
              <a href={photo.licenceUrl} target="_blank" rel="noreferrer">
                {photo.licence}
              </a>
            ) : (
              photo.licence
            )}
            , recadrée ·{" "}
            <a href={photo.source} target="_blank" rel="noreferrer">
              Commons
            </a>
          </span>
        </section>
      ) : null}

      {course.arrivee_definitive && course.ordre_arrivee ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Arrivée officielle</h3>
          <ol className="arrivee-liste">
            {podiumArrivee.map((ligne) => (
              <li key={ligne.rang} className="arrivee-ligne">
                <span className={`place-chip${ligne.rang === 1 ? " p1" : ligne.rang === 2 ? " p2" : " p3"}`}>
                  {ligne.rang}
                </span>
                <span className="arrivee-nom">{ligne.nom}</span>
                <span className="small muted nowrap">n°{ligne.numeros.join("-")}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {meteo && (meteo.temperature_c !== null || meteo.precipitations_7j_mm !== null) ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="meteo-avec-icone" style={{ marginBottom: 10 }}>
            <MeteoIcon
              nebulosite={course.meteo_nebulosite}
              precipitations={meteo.precipitations_jour_mm}
              taille={26}
              className="meteo-icone"
            />
            <h3 style={{ margin: 0 }}>Météo et état du sol</h3>
          </div>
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

      {!premium ? (
        <VerrouPremium
          titre="Pronostic"
          description="Le classement probabiliste des partants, la comparaison avec les cotes du marché et la lecture du modèle pour cette course."
          points={[
            "Probabilités de victoire de chaque partant.",
            "Comparaison avec les probabilités implicites des cotes.",
            "Rapport du modèle sur les courses déjà courues.",
          ]}
        />
      ) : pronostics.length > 0 ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2>Pronostic</h2>
          {!pronostics[0].calibre ? (
            <div className="notice" style={{ margin: "10px 0 16px" }}>
              Modèle non calibré : l&apos;historique collecté est encore trop court pour ajuster
              les probabilités. Les pourcentages sont indicatifs et ne constituent pas une
              estimation fiable.
            </div>
          ) : null}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="num">Rang</th>
                  <th className="num">N°</th>
                  <th>Cheval</th>
                  <th className="num">Modèle</th>
                  <th className="num">Cote</th>
                  <th className="num">Proba marché</th>
                </tr>
              </thead>
              <tbody>
                {pronostics.map((ligne) => (
                  <tr key={ligne.num_pmu}>
                    <td className="num">{ligne.rang}</td>
                    <td className="num">{ligne.num_pmu}</td>
                    <td>
                      <span className="nom-avec-avatar">
                        <AvatarCheval nom={ligne.nom ?? String(ligne.num_pmu)} taille={28} />
                        <span>
                          {ligne.nom ?? "—"}
                          <span className="small muted" style={{ display: "block" }}>
                            {ligne.driver ?? "—"} ·{" "}
                            {ligne.deferre ? formatDeferre(ligne.deferre) : "sans déferrage"}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="num">
                      <span className="proba-cell">
                        <span
                          className="proba-bar"
                          style={{ width: `${Math.min(100, Math.round(ligne.probabilite * 100))}%` }}
                        />
                        <span className="proba-value">{formatProbability(ligne.probabilite)}</span>
                      </span>
                    </td>
                    <td className="num">{formatOdds(ligne.cote)}</td>
                    <td className="num">{formatProbability(ligne.proba_marche)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>
            La colonne Modèle est une estimation secondaire, et plus faible que les cotes. Mesuré
            sur 7 335 courses dont l&apos;arrivée est définitive : le modèle obtient 2,31 de
            log-loss contre 2,01 pour le marché, et le meilleur mélange des deux ne retient aucune
            part de modèle. L&apos;écart entre les deux n&apos;est donc pas une opportunité :
            le classement suit les cotes.
          </p>
          <h3 style={{ marginTop: 16 }}>Podium probable</h3>
          <p className="small muted" style={{ marginTop: -4 }}>
            {podium.some((ligne) => ligne.proba_marche !== null)
              ? `Classé par les cotes du marché, lues le ${formatMoment(pronostics[0].calcule_at)} (${formatAge(ageMinutes(pronostics[0].calcule_at))}) : c'est le meilleur estimateur mesuré sur les courses déjà courues.`
              : "Sans cote disponible, classement par le modèle seul, nettement moins fiable."}
          </p>
          <ol className="podium-liste" style={{ marginBottom: 18 }}>
            {podium.map((ligne, index) => (
              <li key={ligne.num_pmu} className="podium-ligne">
                <span className="podium-rang">{index + 1}</span>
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
                <span className="podium-cote">{formatOdds(ligne.cote)}</span>
              </li>
            ))}
          </ol>

          {phrase ? (
            <p className="small muted" style={{ margin: "12px 0 0" }}>
              {phrase}
            </p>
          ) : null}
          <p className="provenance">
            Probabilité produite par le modèle {pronostics[0].modele} à partir de la forme récente
            (5 dernières courses), du taux de victoire du cheval, du driver et de l&apos;entraîneur,
            de la réduction kilométrique, des gains par course et du déferrage. La colonne « marché »
            est la probabilité implicite des cotes PMU après normalisation. Un écart positif signale
            un cheval sur lequel le modèle contredit le marché. Mesuré sur les courses écoulées, le
            modèle se trompe dans ce cas en annonçant près du double de la fréquence réelle : l&apos;écart
            ne désigne donc pas un cheval sous-estimé.
          </p>
        </div>
      ) : null}

      {acces.ouvert ? (
        <DossierCourse
          lignes={dossier}
          mouvements={mouvements}
          distance={course.distance_m}
          hippodrome={nomHippodrome}
          motif={libelleMotif(acces.motif)}
        />
      ) : (
        <DossierVerrouille courseId={course.id} />
      )}

      <div className="card">
        <div className="section-head" style={{ justifyContent: "space-between" }}>
          <h2>Partants</h2>
          <Link className="button ghost" href={`/comparer?course=${courseId}`}>
            Comparer les partants
          </Link>
        </div>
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
                    <span className="nom-avec-avatar">
                      <AvatarCheval nom={partant.nom} taille={26} />
                      <span>
                        {partant.cheval_id ? (
                          <Link href={`/chevaux/${encodeURIComponent(partant.cheval_id)}`}>
                            {partant.nom}
                          </Link>
                        ) : (
                          partant.nom
                        )}
                        <span className="small muted mono" style={{ display: "block" }}>
                          {partant.race ?? ""}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="num">{partant.age ?? "—"}</td>
                  <td>{partant.driver ?? "—"}</td>
                  <td>{partant.entraineur ?? "—"}</td>
                  <td className="small">
                    <span className="mono">{partant.musique ?? "—"}</span>
                    {resumerMusique(partant.musique) ? (
                      <span className="repere">{resumerMusique(partant.musique)}</span>
                    ) : null}
                  </td>
                  <td className="small">
                    <span className={`deferrage-cell ${partant.deferre ? "actif" : "inactif"}`}>
                      <FerACheval taille={15} plein={Boolean(partant.deferre)} />
                      {formatDeferre(partant.deferre)}
                    </span>
                    {(() => {
                      const ferrage = ferrageParNumero.get(partant.num_pmu);
                      if (!ferrage || ferrage.courses < 3) return null;
                      return (
                        <span
                          className="repere"
                          title={`${ferrage.victoires} victoire${ferrage.victoires > 1 ? "s" : ""} en ${ferrage.courses} courses avec ce ferrage`}
                        >
                          {ferrage.victoires}/{ferrage.courses} courses
                        </span>
                      );
                    })()}
                  </td>
                  <td className="num">
                    <span className="cote-valeur">{formatOdds(partant.cote_direct)}</span>
                    <EcartCote cote={partant.cote_direct} reference={partant.cote_reference} />
                  </td>
                  <td className="num">
                    {formatReduction(partant.reduction_km_ms)}
                    {(() => {
                      const rang = rangReduction(partant.reduction_km_ms);
                      if (rang === null || reductions.length < 3) return null;
                      return (
                        <span className={`repere${rang === 1 ? " fort" : ""}`}>
                          {rang === 1 ? "le plus rapide" : `${rang}e du lot`}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="num">
                    <PlaceCell place={partant.place} statut={partant.statut} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ margin: "10px 0 0" }}>
          Colonne cote : la valeur actuelle, puis l&apos;écart avec la cote de référence du PMU
          (celle de l&apos;ouverture des paris). <span className="cote-ecart baisse">▼</span> signifie
          que le cheval est plus joué qu&apos;à l&apos;ouverture,{" "}
          <span className="cote-ecart hausse">▲</span> qu&apos;il est délaissé. Les écarts inférieurs
          à 5 % ne sont pas affichés : ils relèvent du bruit.
        </p>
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
