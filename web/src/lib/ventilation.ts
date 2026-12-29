export type TauxBrut = {
  cle: string;
  departs: number;
  victoires: number;
  podiums: number;
  taux: number | null;
};

export type TauxLigne = TauxBrut & {
  libelle: string;
};

export type PartieTerminee = {
  date_course: string;
  hippodrome: string;
  distance_m: number | null;
  place: number | null;
};

const nombre = new Intl.NumberFormat("fr-FR");

export function trancheDistance(distance: number | null): number | null {
  if (distance === null || !Number.isFinite(distance) || distance <= 0) return null;
  return Math.floor(distance / 500) * 500;
}

export function libelleTranche(tranche: number): string {
  return `${nombre.format(tranche)} – ${nombre.format(tranche + 499)} m`;
}

function agreger(
  parties: PartieTerminee[],
  cleDe: (partie: PartieTerminee) => string | null,
  libelleDe: (cle: string) => string,
): TauxLigne[] {
  const seaux = new Map<string, { departs: number; victoires: number; podiums: number }>();
  for (const partie of parties) {
    const cle = cleDe(partie);
    if (cle === null) continue;
    const seau = seaux.get(cle) ?? { departs: 0, victoires: 0, podiums: 0 };
    seau.departs += 1;
    if (partie.place === 1) seau.victoires += 1;
    if (partie.place !== null && partie.place <= 3) seau.podiums += 1;
    seaux.set(cle, seau);
  }
  return [...seaux.entries()]
    .map(([cle, seau]) => ({
      cle,
      libelle: libelleDe(cle),
      departs: seau.departs,
      victoires: seau.victoires,
      podiums: seau.podiums,
      taux: seau.departs === 0 ? null : (seau.victoires / seau.departs) * 100,
    }))
    .sort((a, b) => (b.taux ?? 0) - (a.taux ?? 0) || b.departs - a.departs);
}

export function ventilerParDistance(parties: PartieTerminee[]): TauxLigne[] {
  return agreger(
    parties,
    (partie) => {
      const tranche = trancheDistance(partie.distance_m);
      return tranche === null ? null : String(tranche);
    },
    (cle) => libelleTranche(Number(cle)),
  );
}

export function ventilerParHippodrome(parties: PartieTerminee[]): TauxLigne[] {
  return agreger(
    parties,
    (partie) => (partie.hippodrome ? partie.hippodrome : null),
    (cle) => cle,
  );
}

export function serieDesDernieresCourses(
  parties: PartieTerminee[],
  nombreCourses = 10,
): PartieTerminee[] {
  return parties.slice(0, Math.max(0, nombreCourses)).reverse();
}

export function tauxMoyen(lignes: TauxLigne[]): number | null {
  const departs = lignes.reduce((total, ligne) => total + ligne.departs, 0);
  if (departs === 0) return null;
  const victoires = lignes.reduce((total, ligne) => total + ligne.victoires, 0);
  return (victoires / departs) * 100;
}
