export type SortieCheval = {
  cheval_id: string;
  date_course: string;
  hippodrome_code: string | null;
  distance_m: number | null;
  place: number | null;
  driver: string | null;
};

export type Bilan = {
  courses: number;
  victoires: number;
  podiums: number;
  taux: number | null;
};

export type PartantPourDossier = {
  num_pmu: number;
  nom: string;
  cheval_id: string | null;
  driver: string | null;
  cote_direct: number | null;
  deferre: string | null;
};

export type LigneDossier = {
  num_pmu: number;
  nom: string;
  cheval_id: string | null;
  cote: number | null;
  deferre: string | null;
  forme: (number | null)[];
  global: Bilan;
  distance: Bilan;
  hippodrome: Bilan;
  driver: Bilan;
  distanceCible: number | null;
};

const TOLERANCE_DISTANCE_M = 250;

function taux(victoires: number, courses: number): number | null {
  if (courses === 0) return null;
  return (victoires / courses) * 100;
}

export function bilan(sorties: SortieCheval[]): Bilan {
  const courses = sorties.length;
  const victoires = sorties.filter((sortie) => sortie.place === 1).length;
  const podiums = sorties.filter(
    (sortie) => sortie.place !== null && sortie.place <= 3,
  ).length;
  return { courses, victoires, podiums, taux: taux(victoires, courses) };
}

export function bilanDistance(sorties: SortieCheval[], distance: number | null): Bilan {
  if (distance === null) return bilan([]);
  return bilan(
    sorties.filter(
      (sortie) =>
        sortie.distance_m !== null &&
        Math.abs(sortie.distance_m - distance) <= TOLERANCE_DISTANCE_M,
    ),
  );
}

export function bilanHippodrome(sorties: SortieCheval[], code: string | null): Bilan {
  if (code === null) return bilan([]);
  return bilan(sorties.filter((sortie) => sortie.hippodrome_code === code));
}

export function bilanDriver(sorties: SortieCheval[], driver: string | null): Bilan {
  if (driver === null) return bilan([]);
  return bilan(sorties.filter((sortie) => sortie.driver === driver));
}

export function forme(sorties: SortieCheval[], nombre = 5): (number | null)[] {
  return sorties.slice(0, nombre).map((sortie) => sortie.place);
}

export function construireDossier(
  partants: PartantPourDossier[],
  sortiesParCheval: Map<string, SortieCheval[]>,
  cible: { distance_m: number | null; hippodrome_code: string | null },
): LigneDossier[] {
  return partants
    .map((partant) => {
      const sorties = partant.cheval_id ? (sortiesParCheval.get(partant.cheval_id) ?? []) : [];
      return {
        num_pmu: partant.num_pmu,
        nom: partant.nom,
        cheval_id: partant.cheval_id,
        cote: partant.cote_direct,
        deferre: partant.deferre,
        forme: forme(sorties),
        global: bilan(sorties),
        distance: bilanDistance(sorties, cible.distance_m),
        hippodrome: bilanHippodrome(sorties, cible.hippodrome_code),
        driver: bilanDriver(sorties, partant.driver),
        distanceCible: cible.distance_m,
      };
    })
    .sort((a, b) => {
      if (a.cote === null && b.cote === null) return a.num_pmu - b.num_pmu;
      if (a.cote === null) return 1;
      if (b.cote === null) return -1;
      return a.cote - b.cote;
    });
}

export function regrouperParCheval(sorties: SortieCheval[]): Map<string, SortieCheval[]> {
  const parCheval = new Map<string, SortieCheval[]>();
  for (const sortie of sorties) {
    const existantes = parCheval.get(sortie.cheval_id);
    if (existantes) existantes.push(sortie);
    else parCheval.set(sortie.cheval_id, [sortie]);
  }
  return parCheval;
}
