import type { PartieTerminee, TauxLigne } from "@/lib/ventilation";

const LARGEUR = 720;
const HAUTEUR = 252;
const MARGE = { haut: 20, droite: 16, bas: 56, gauche: 34 };

const COULEUR_PLACE: Record<number, string> = {
  1: "var(--gold)",
  2: "#6b7a90",
  3: "#b4652a",
};

function couleurPlace(place: number | null): string {
  if (place === null) return "var(--red)";
  return COULEUR_PLACE[place] ?? "var(--accent)";
}

function etiquette(place: number | null): string {
  if (place === null) return "non classé";
  return place === 1 ? "1er" : `${place}e`;
}

function dateCourte(date: string): string {
  const morceaux = date.split("-");
  if (morceaux.length !== 3) return date;
  return `${morceaux[2]}/${morceaux[1]}`;
}

function tronquer(texte: string, longueur: number): string {
  return texte.length > longueur ? `${texte.slice(0, longueur - 1)}…` : texte;
}

export function CourbePlaces({ points }: { points: PartieTerminee[] }) {
  if (points.length === 0) return null;

  const placesClassees = points
    .map((point) => point.place)
    .filter((place): place is number => place !== null);
  const aUnNonClasse = points.some((point) => point.place === null);
  const plusMauvaisePlace = placesClassees.length > 0 ? Math.max(...placesClassees) : 3;
  const maxPlace = Math.max(3, Math.min(10, plusMauvaisePlace));
  const lignes = maxPlace + (aUnNonClasse ? 1 : 0);
  const indexNonClasse = maxPlace;

  const largeurUtile = LARGEUR - MARGE.gauche - MARGE.droite;
  const hauteurUtile = HAUTEUR - MARGE.haut - MARGE.bas;
  const pasY = lignes > 1 ? hauteurUtile / (lignes - 1) : 0;
  const pasX = points.length > 1 ? largeurUtile / (points.length - 1) : 0;

  const x = (index: number) =>
    points.length > 1 ? MARGE.gauche + index * pasX : MARGE.gauche + largeurUtile / 2;
  const yPlace = (place: number) => MARGE.haut + (Math.min(place, maxPlace) - 1) * pasY;
  const yNonClasse = MARGE.haut + indexNonClasse * pasY;

  const segments: { x: number; y: number }[][] = [];
  let courant: { x: number; y: number }[] = [];
  points.forEach((point, index) => {
    if (point.place === null) {
      if (courant.length > 0) segments.push(courant);
      courant = [];
      return;
    }
    courant.push({ x: x(index), y: yPlace(point.place) });
  });
  if (courant.length > 0) segments.push(courant);

  return (
    <figure className="courbe">
      <svg
        viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
        role="img"
        aria-label={`Places obtenues sur les ${points.length} dernières courses, de la plus ancienne à la plus récente`}
      >
        {Array.from({ length: maxPlace }, (_, index) => index + 1).map((place) => (
          <g key={`grille-${place}`}>
            <line
              x1={MARGE.gauche}
              x2={LARGEUR - MARGE.droite}
              y1={yPlace(place)}
              y2={yPlace(place)}
              className="courbe-grille"
            />
            <text x={MARGE.gauche - 8} y={yPlace(place)} className="courbe-axe" textAnchor="end">
              {place}
            </text>
          </g>
        ))}

        {aUnNonClasse ? (
          <g>
            <line
              x1={MARGE.gauche}
              x2={LARGEUR - MARGE.droite}
              y1={yNonClasse}
              y2={yNonClasse}
              className="courbe-grille courbe-grille--non-classe"
            />
            <text x={MARGE.gauche - 8} y={yNonClasse} className="courbe-axe" textAnchor="end">
              NC
            </text>
          </g>
        ) : null}

        {segments.map((segment, index) =>
          segment.length > 1 ? (
            <polyline
              key={`segment-${index}`}
              className="courbe-trait"
              points={segment.map((point) => `${point.x},${point.y}`).join(" ")}
            />
          ) : null,
        )}

        {points.map((point, index) => {
          const nonClasse = point.place === null;
          const cy = nonClasse ? yNonClasse : yPlace(point.place as number);
          return (
            <g key={`${point.date_course}-${index}`}>
              <title>
                {`${dateCourte(point.date_course)} · ${point.hippodrome} · ${
                  point.distance_m === null
                    ? "distance inconnue"
                    : `${new Intl.NumberFormat("fr-FR").format(point.distance_m)} m`
                } · ${etiquette(point.place)}`}
              </title>
              <circle
                cx={x(index)}
                cy={cy}
                r={9}
                fill={couleurPlace(point.place)}
                className="courbe-point"
              />
              <text x={x(index)} y={cy + 3.4} className="courbe-point-texte" textAnchor="middle">
                {nonClasse ? "NC" : point.place}
              </text>
              <text x={x(index)} y={HAUTEUR - MARGE.bas + 20} className="courbe-date" textAnchor="middle">
                {dateCourte(point.date_course)}
              </text>
              <text
                x={x(index)}
                y={HAUTEUR - MARGE.bas + 36}
                className="courbe-hippodrome"
                textAnchor="middle"
              >
                {tronquer(point.hippodrome, 9)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="courbe-legende">
        <span>
          <i className="courbe-puce" style={{ background: "var(--gold)" }} />
          1er
        </span>
        <span>
          <i className="courbe-puce" style={{ background: "#6b7a90" }} />
          2e
        </span>
        <span>
          <i className="courbe-puce" style={{ background: "#b4652a" }} />
          3e
        </span>
        <span>
          <i className="courbe-puce" style={{ background: "var(--accent)" }} />
          autre place
        </span>
        <span>
          <i className="courbe-puce" style={{ background: "var(--red)" }} />
          non classé
        </span>
      </figcaption>
    </figure>
  );
}

export function BarresTaux({
  lignes,
  reference = null,
  maximum = null,
}: {
  lignes: TauxLigne[];
  reference?: number | null;
  maximum?: number | null;
}) {
  if (lignes.length === 0) return null;

  const plusHaut = Math.max(0, ...lignes.map((ligne) => ligne.taux ?? 0));
  const axe =
    maximum ?? Math.max(10, Math.ceil((plusHaut <= 0 ? 10 : plusHaut) / 5) * 5);
  const pourcentage = (valeur: number) => Math.max(0, Math.min(100, (valeur / axe) * 100));

  return (
    <div className="taux-barres">
      {lignes.map((ligne) => (
        <div className="taux-ligne" key={ligne.cle}>
          <span className="taux-cle" title={ligne.libelle}>
            {ligne.libelle}
          </span>
          <span className="taux-piste">
            <span
              className={`taux-remplissage${ligne.taux !== null && ligne.taux >= axe * 0.75 ? " fort" : ""}`}
              style={{ width: `${pourcentage(ligne.taux ?? 0)}%` }}
            />
            {reference !== null ? (
              <span className="taux-repere" style={{ left: `${pourcentage(reference)}%` }} />
            ) : null}
          </span>
          <span className="taux-valeur">
            {ligne.taux === null
              ? "—"
              : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(ligne.taux)} %`}
          </span>
          <span className="taux-detail">
            {ligne.departs} {ligne.departs > 1 ? "courses" : "course"}
            {ligne.victoires > 0
              ? ` · ${ligne.victoires} ${ligne.victoires > 1 ? "victoires" : "victoire"}`
              : ""}
          </span>
        </div>
      ))}
      <p className="taux-echelle">
        Échelle de 0 à {new Intl.NumberFormat("fr-FR").format(axe)} % de victoires
        {reference !== null
          ? ` · repère vertical : moyenne générale à ${new Intl.NumberFormat("fr-FR", {
              maximumFractionDigits: 1,
            }).format(reference)} %`
          : ""}
      </p>
    </div>
  );
}
