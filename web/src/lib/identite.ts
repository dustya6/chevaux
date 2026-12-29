export type Coordonnees = {
  nom: string | null;
  statut: string | null;
  adresse: string | null;
  immatriculation: string | null;
  email: string | null;
  telephone: string | null;
};

export const SITE = {
  nom: "Chevaux",
  url: "https://dustysmp.tirgroupe.ch",
  majLe: "29 décembre 2026",
} as const;

export const EDITEUR: Coordonnees = {
  nom: null,
  statut: null,
  adresse: null,
  immatriculation: null,
  email: "leon@tirgroupe.ch",
  telephone: null,
};

export const HEBERGEUR: Coordonnees = {
  nom: null,
  statut: null,
  adresse: null,
  immatriculation: null,
  email: null,
  telephone: null,
};

const LIBELLES: Record<keyof Coordonnees, string> = {
  nom: "nom ou raison sociale",
  statut: "statut juridique",
  adresse: "adresse postale",
  immatriculation: "numéro d'immatriculation (SIRET)",
  email: "adresse email de contact",
  telephone: "téléphone",
};

export function champsManquants(
  coordonnees: Coordonnees,
  prefixe: string,
  cles: (keyof Coordonnees)[] | null = null,
): string[] {
  const examinees = cles ?? (Object.keys(coordonnees) as (keyof Coordonnees)[]);
  return examinees
    .filter((cle) => coordonnees[cle] === null)
    .map((cle) => `${prefixe}${LIBELLES[cle]}`);
}

export function valeur(entree: string | null): string | null {
  return entree === null || entree.trim().length === 0 ? null : entree;
}
