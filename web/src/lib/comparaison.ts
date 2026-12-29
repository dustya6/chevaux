export type Sortie = {
  cheval_id: string;
  date_course: string;
  hippodrome: string | null;
  distance_m: number | null;
  place: number | null;
  driver: string | null;
  entraineur: string | null;
  humidite: string | null;
};

export type Bilan = {
  courses: number;
  victoires: number;
  podiums: number;
  non_places: number;
  disqualifie: number;
  taux_victoire: number;
  taux_podium: number;
};

export type Repartition = {
  cle: string;
  courses: number;
  victoires: number;
  podiums: number;
  taux_podium: number;
};

export type ProfilCheval = {
  cheval_id: string;
  bilan: Bilan;
  dernieres: Sortie[];
  par_distance: Repartition[];
  par_hippodrome: Repartition[];
  par_piste: Repartition[];
  distance_favorite: string | null;
  distance_exacte: string | null;
  regularite: number | null;
  taux_top5: number | null;
  driver_principal: { nom: string; courses: number; victoires: number } | null;
  entraineur_principal: { nom: string; courses: number; victoires: number } | null;
};

const LIBELLES_PISTE: Record<string, string> = {
  sec: "terrain sec",
  humide: "terrain humide",
  tres_humide: "terrain très humide",
  detrempe: "terrain détrempé",
};

export function libellePiste(cle: string): string {
  return LIBELLES_PISTE[cle] ?? cle;
}

export function trancheDistance(distance: number | null): string | null {
  if (distance === null) return null;
  if (distance < 2200) return "moins de 2 200 m";
  if (distance < 2600) return "2 200 à 2 600 m";
  if (distance < 2900) return "2 600 à 2 900 m";
  return "plus de 2 900 m";
}

function taux(numerateur: number, denominateur: number): number {
  return denominateur === 0 ? 0 : Math.round((1000 * numerateur) / denominateur) / 10;
}

export function bilanDepuis(sorties: Sortie[]): Bilan {
  const courses = sorties.length;
  const victoires = sorties.filter((sortie) => sortie.place === 1).length;
  const podiums = sorties.filter((sortie) => sortie.place !== null && sortie.place <= 3).length;
  const disqualifie = sorties.filter((sortie) => sortie.place === null).length;
  return {
    courses,
    victoires,
    podiums,
    disqualifie,
    non_places: courses - podiums - disqualifie,
    taux_victoire: taux(victoires, courses),
    taux_podium: taux(podiums, courses),
  };
}

function regrouper(
  sorties: Sortie[],
  cle: (sortie: Sortie) => string | null,
): Repartition[] {
  const seaux = new Map<string, Sortie[]>();
  for (const sortie of sorties) {
    const valeur = cle(sortie);
    if (valeur === null) continue;
    seaux.set(valeur, [...(seaux.get(valeur) ?? []), sortie]);
  }
  return [...seaux.entries()]
    .map(([nom, liste]) => {
      const victoires = liste.filter((element) => element.place === 1).length;
      const podiums = liste.filter(
        (element) => element.place !== null && element.place <= 3,
      ).length;
      return {
        cle: nom,
        courses: liste.length,
        victoires,
        podiums,
        taux_podium: taux(podiums, liste.length),
      };
    })
    .sort((a, b) => b.courses - a.courses);
}

function principal(
  sorties: Sortie[],
  champ: (sortie: Sortie) => string | null,
): { nom: string; courses: number; victoires: number } | null {
  const compte = new Map<string, Sortie[]>();
  for (const sortie of sorties) {
    const valeur = champ(sortie);
    if (!valeur) continue;
    compte.set(valeur, [...(compte.get(valeur) ?? []), sortie]);
  }
  const meilleur = [...compte.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  if (!meilleur) return null;
  return {
    nom: meilleur[0],
    courses: meilleur[1].length,
    victoires: meilleur[1].filter((sortie) => sortie.place === 1).length,
  };
}

export function regularite(sorties: Sortie[]): number | null {
  if (sorties.length < 3) return null;
  const terminees = sorties.filter((sortie) => sortie.place !== null).length;
  return Math.round((1000 * terminees) / sorties.length) / 10;
}

export function profil(sorties: Sortie[]): ProfilCheval {
  const ordonnees = [...sorties].sort((a, b) => (a.date_course < b.date_course ? 1 : -1));
  const dernieres = ordonnees.slice(0, 10);
  const parDistance = regrouper(ordonnees, (sortie) => trancheDistance(sortie.distance_m));
  const parHippodrome = regrouper(ordonnees, (sortie) => sortie.hippodrome).slice(0, 6);
  const parPiste = regrouper(ordonnees, (sortie) => sortie.humidite);
  const fiables = parDistance.filter((ligne) => ligne.courses >= 3);
  const meilleure = [...fiables].sort((a, b) => b.taux_podium - a.taux_podium)[0];

  return {
    cheval_id: ordonnees[0]?.cheval_id ?? "",
    bilan: bilanDepuis(ordonnees),
    dernieres,
    par_distance: parDistance,
    par_hippodrome: parHippodrome,
    par_piste: parPiste,
    distance_favorite: meilleure && meilleure.taux_podium > 0 ? meilleure.cle : null,
    distance_exacte: distanceFavoriteExacte(ordonnees),
    regularite: regularite(ordonnees),
    taux_top5: tauxTop5(ordonnees),
    driver_principal: principal(ordonnees, (sortie) => sortie.driver),
    entraineur_principal: principal(ordonnees, (sortie) => sortie.entraineur),
  };
}

export function formaterDernieres(sorties: Sortie[]): string {
  if (sorties.length === 0) return "—";
  return sorties
    .map((sortie) => (sortie.place === null ? "D" : String(sortie.place)))
    .join("-");
}

export type AnalyseComparaison = {
  cheval_id: string;
  nom: string;
  phrases: string[];
};

const SEUIL_FIABLE = 5;

function pourcent(valeur: number): string {
  return `${valeur.toFixed(1).replace(".", ",")} %`;
}

export function analyser(
  chevaux: { cheval_id: string; nom: string; profil: ProfilCheval }[],
): AnalyseComparaison[] {
  const resultats: AnalyseComparaison[] = chevaux.map((cheval) => {
    const phrases: string[] = [];
    const { bilan, par_distance, par_piste, par_hippodrome, regularite: reg } = cheval.profil;

    if (bilan.courses === 0) {
      phrases.push("Aucune course mesurée : impossible de conclure quoi que ce soit.");
      return { cheval_id: cheval.cheval_id, nom: cheval.nom, phrases };
    }

    if (bilan.courses < SEUIL_FIABLE) {
      phrases.push(
        `Seulement ${bilan.courses} course${bilan.courses > 1 ? "s" : ""} mesurée${
          bilan.courses > 1 ? "s" : ""
        } : les taux qui suivent sont fragiles.`,
      );
    }

    if (bilan.victoires > 0) {
      phrases.push(
        `${bilan.victoires} victoire${bilan.victoires > 1 ? "s" : ""} en ${bilan.courses} course${
          bilan.courses > 1 ? "s" : ""
        }, ` +
          `soit ${pourcent(bilan.taux_victoire)} et ${pourcent(bilan.taux_podium)} de podiums.`,
      );
    } else {
      phrases.push(
        `Aucune victoire en ${bilan.courses} course${bilan.courses > 1 ? "s" : ""} ` +
          `(${pourcent(bilan.taux_podium)} de podiums).`,
      );
    }

    if (reg !== null) {
      phrases.push(`Il termine ses courses dans ${pourcent(reg)} des cas.`);
    }

    const meilleureDistance = [...par_distance]
      .filter((ligne) => ligne.courses >= 3 && ligne.podiums > 0)
      .sort((a, b) => b.taux_podium - a.taux_podium)[0];
    if (meilleureDistance) {
      phrases.push(
        `Sa distance la plus favorable est ${meilleureDistance.cle} ` +
          `(${meilleureDistance.podiums} podium${meilleureDistance.podiums > 1 ? "s" : ""} ` +
          `en ${meilleureDistance.courses} courses).`,
      );
    }

    const meilleurePiste = [...par_piste]
      .filter((ligne) => ligne.courses >= 3 && ligne.podiums > 0)
      .sort((a, b) => b.taux_podium - a.taux_podium)[0];
    if (meilleurePiste) {
      phrases.push(
        `Sur ${libellePiste(meilleurePiste.cle)}, ${meilleurePiste.podiums} podium${
          meilleurePiste.podiums > 1 ? "s" : ""
        } en ${meilleurePiste.courses} courses.`,
      );
    }

    const hippodromeFort = [...par_hippodrome]
      .filter((ligne) => ligne.victoires > 0)
      .sort((a, b) => b.victoires - a.victoires)[0];
    if (hippodromeFort) {
      phrases.push(
        `${hippodromeFort.victoires} de ses victoires à ${hippodromeFort.cle}.`,
      );
    }

    if (bilan.disqualifie > 0) {
      phrases.push(
        `${bilan.disqualifie} course${bilan.disqualifie > 1 ? "s" : ""} non terminée${
          bilan.disqualifie > 1 ? "s" : ""
        } (disqualification), à surveiller.`,
      );
    }

    return { cheval_id: cheval.cheval_id, nom: cheval.nom, phrases };
  });

  const fiables = chevaux.filter((cheval) => cheval.profil.bilan.courses >= SEUIL_FIABLE);
  if (fiables.length >= 2) {
    const parTaux = [...fiables].sort(
      (a, b) => b.profil.bilan.taux_victoire - a.profil.bilan.taux_victoire,
    );
    const premier = parTaux[0];
    const dernier = parTaux[parTaux.length - 1];
    if (premier.profil.bilan.taux_victoire > dernier.profil.bilan.taux_victoire) {
      const ligne = resultats.find((element) => element.cheval_id === premier.cheval_id);
      ligne?.phrases.push(
        `Meilleur taux de victoire du comparatif : ${pourcent(
          premier.profil.bilan.taux_victoire,
        )} contre ${pourcent(dernier.profil.bilan.taux_victoire)} pour ${dernier.nom}.`,
      );
    }
  }

  return resultats;
}

export const COULEURS_25 = [
  "#0e7a6a", "#b45309", "#4c5fd5", "#9c2f63", "#5b6b12",
  "#0b6e99", "#8a3ab0", "#a16207", "#1d7a3d", "#c2410c",
  "#3f5f8f", "#7c2d6b", "#0f766e", "#915f00", "#2f4bb5",
  "#a3324b", "#4d7c0f", "#6b46c1", "#0d6b5f", "#b35c00",
  "#2563a8", "#8c2f39", "#5a7d18", "#7a3e9d", "#117a65",
];

function empreinte(valeur: string): number {
  let total = 0;
  for (let index = 0; index < valeur.length; index += 1) {
    total = (total * 31 + valeur.charCodeAt(index)) % 99991;
  }
  return total;
}

export function couleurCheval(id: string, dejaPrises: string[]): string {
  const depart = empreinte(id) % COULEURS_25.length;
  for (let pas = 0; pas < COULEURS_25.length; pas += 1) {
    const candidate = COULEURS_25[(depart + pas) % COULEURS_25.length];
    if (!dejaPrises.includes(candidate)) return candidate;
  }
  return COULEURS_25[depart];
}

export function distanceFavoriteExacte(sorties: Sortie[]): string | null {
  const gagnantes = sorties.filter((sortie) => sortie.place !== null && sortie.place <= 3);
  const base = gagnantes.length > 0 ? gagnantes : sorties;
  const compte = new Map<number, { total: number; podiums: number }>();
  for (const sortie of base) {
    if (sortie.distance_m === null) continue;
    const courant = compte.get(sortie.distance_m) ?? { total: 0, podiums: 0 };
    courant.total += 1;
    if (sortie.place !== null && sortie.place <= 3) courant.podiums += 1;
    compte.set(sortie.distance_m, courant);
  }
  const meilleure = [...compte.entries()]
    .filter(([, valeur]) => valeur.total >= 2)
    .sort((a, b) => b[1].podiums - a[1].podiums || b[1].total - a[1].total)[0];
  if (!meilleure) return null;
  return `${new Intl.NumberFormat("fr-FR").format(meilleure[0])} m`;
}

export function tauxTop5(sorties: Sortie[]): number | null {
  if (sorties.length === 0) return null;
  const dedans = sorties.filter((sortie) => sortie.place !== null && sortie.place <= 5).length;
  return Math.round((1000 * dedans) / sorties.length) / 10;
}
