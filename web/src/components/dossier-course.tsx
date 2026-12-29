import Link from "next/link";

import type { LigneDossier, Bilan } from "@/lib/dossier";
import type { CoteMouvement } from "@/lib/queries";
import { formatOdds } from "@/lib/format";
import { PRIX, VITRINES_PAR_JOUR } from "@/lib/premium";

const nombre = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

function placeTone(place: number | null): string {
  if (place === 1) return " p1";
  if (place === 2) return " p2";
  if (place === 3) return " p3";
  return "";
}

function Forme({ places }: { places: (number | null)[] }) {
  if (places.length === 0) return <span className="muted small">—</span>;
  return (
    <span className="forme">
      {places.map((place, index) => (
        <span
          key={`${index}-${place ?? "nc"}`}
          className={`place-chip${placeTone(place)}`}
          title={place === null ? "non classé" : `${place}e`}
        >
          {place === null ? "D" : place}
        </span>
      ))}
    </span>
  );
}

function Cellule({ bilan }: { bilan: Bilan }) {
  if (bilan.courses === 0) return <span className="muted small">—</span>;
  return (
    <span className="bilan-cellule">
      <span className="mono small">
        {bilan.victoires}/{bilan.courses}
      </span>
      <span className="small muted">{nombre.format(bilan.taux ?? 0)} %</span>
    </span>
  );
}

export function DossierCourse({
  lignes,
  mouvements,
  distance,
  hippodrome,
  motif,
}: {
  lignes: LigneDossier[];
  mouvements: CoteMouvement[];
  distance: number | null;
  hippodrome: string | null;
  motif: string;
}) {
  const parNumero = new Map(mouvements.map((ligne) => [ligne.num_pmu, ligne]));
  const avecMouvement = lignes.filter((ligne) => (parNumero.get(ligne.num_pmu)?.releves ?? 0) > 1);

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="section-head" style={{ justifyContent: "space-between" }}>
        <h2>Dossier de course</h2>
        <span className="badge accent">{motif}</span>
      </div>

      <h3>Mouvements de cotes</h3>
      {avecMouvement.length === 0 ? (
        <p className="muted small">
          Les cotes de cette course n&apos;ont pas encore bougé : le dossier s&apos;enrichit à chaque
          relevé, toutes les demi-heures.
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="num">N°</th>
                <th>Cheval</th>
                <th className="num">Ouverture</th>
                <th className="num">Actuelle</th>
                <th className="num">Variation</th>
                <th className="num">Min – max</th>
                <th className="num">Relevés</th>
              </tr>
            </thead>
            <tbody>
              {avecMouvement.map((ligne) => {
                const mouvement = parNumero.get(ligne.num_pmu);
                if (!mouvement || mouvement.cote_ouverture === null) return null;
                const derniere = mouvement.cote_derniere ?? mouvement.cote_ouverture;
                const variation =
                  mouvement.cote_ouverture > 0
                    ? ((derniere - mouvement.cote_ouverture) / mouvement.cote_ouverture) * 100
                    : 0;
                const baisse = variation < -4;
                const hausse = variation > 4;
                return (
                  <tr key={ligne.num_pmu}>
                    <td className="num mono">{ligne.num_pmu}</td>
                    <td>{ligne.nom}</td>
                    <td className="num">{formatOdds(mouvement.cote_ouverture)}</td>
                    <td className="num">{formatOdds(derniere)}</td>
                    <td className={`num ${baisse ? "variation-baisse" : hausse ? "variation-hausse" : ""}`}>
                      {baisse ? "▼ " : hausse ? "▲ " : ""}
                      {nombre.format(Math.abs(variation))} %
                    </td>
                    <td className="num small">
                      {formatOdds(mouvement.cote_min)} – {formatOdds(mouvement.cote_max)}
                    </td>
                    <td className="num small muted">{mouvement.releves}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted" style={{ margin: "8px 0 20px" }}>
        Une cote qui baisse signifie que l&apos;argent arrive sur le cheval. Les variations
        inférieures à 5 % ne sont pas signalées.
      </p>

      <h3>Rendement dans les conditions du jour</h3>
      <p className="muted small">
        Distance {distance === null ? "inconnue" : `${nombre.format(distance)} m (à 250 m près)`} ·
        hippodrome {hippodrome ?? "non identifié"} · driver aligné. Les victoires et les courses
        comptent les disqualifications comme des défaites.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th className="num">N°</th>
              <th>Cheval</th>
              <th className="num">Cote</th>
              <th>Forme</th>
              <th className="num">Cette distance</th>
              <th className="num">Cet hippodrome</th>
              <th className="num">Ce driver</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((ligne) => (
              <tr key={ligne.num_pmu}>
                <td className="num mono">{ligne.num_pmu}</td>
                <td>
                  {ligne.cheval_id ? (
                    <Link href={`/chevaux/${encodeURIComponent(ligne.cheval_id)}`}>{ligne.nom}</Link>
                  ) : (
                    ligne.nom
                  )}
                </td>
                <td className="num">{formatOdds(ligne.cote)}</td>
                <td>
                  <Forme places={ligne.forme} />
                </td>
                <td className="num">
                  <Cellule bilan={ligne.distance} />
                </td>
                <td className="num">
                  <Cellule bilan={ligne.hippodrome} />
                </td>
                <td className="num">
                  <Cellule bilan={ligne.driver} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted" style={{ margin: "8px 0 0" }}>
        Forme : les cinq dernières places, de la plus récente à la plus ancienne. « D » signale une
        course terminée sans place. Les colonnes de rendement affichent victoires / courses, puis le
        taux de victoire.
      </p>
    </div>
  );
}

export function DossierVerrouille({ courseId }: { courseId: number }) {
  return (
    <div className="card dossier-verrou" style={{ marginBottom: 20 }}>
      <div className="section-head" style={{ justifyContent: "space-between" }}>
        <h2>Dossier de course</h2>
        <span className="badge gold">Premium</span>
      </div>
      <p className="muted small">
        Pour cette course, le dossier complet est réservé aux abonnés. {VITRINES_PAR_JOUR} courses
        sont offertes chaque jour, et toutes les courses déjà courues restent consultables.
      </p>
      <ul className="liste-simple">
        <li>Mouvements de cotes depuis l&apos;ouverture des paris.</li>
        <li>Forme de chaque partant, disqualifications comprises.</li>
        <li>Rendement à cette distance, sur cet hippodrome, avec ce driver.</li>
      </ul>
      <div className="apercu-floute" aria-hidden="true">
        {[0, 1, 2].map((ligne) => (
          <div className="apercu-ligne" key={ligne}>
            <span />
            <span />
            <span />
            <span />
          </div>
        ))}
      </div>
      <div className="actions-ligne">
        <Link href="/premium" className="button">
          Voir la formule · {PRIX.mensuel.toFixed(2).replace(".", ",")} € / mois
        </Link>
        <Link href="/connexion" className="button ghost">
          J&apos;ai déjà un compte
        </Link>
        <Link href="/courses" className="button ghost">
          Une course offerte aujourd&apos;hui
        </Link>
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        Course n°{courseId} · le classement par les cotes, les partants et les arrivées restent
        gratuits.
      </p>
    </div>
  );
}
