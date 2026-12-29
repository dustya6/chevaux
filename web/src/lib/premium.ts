import type { Utilisateur } from "./auth";

export const PRIX = { mensuel: 7.9, annuel: 59 } as const;
export const VITRINES_PAR_JOUR = 2;

export function aujourdhuiParis(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

export function estPremium(utilisateur: Utilisateur | null): boolean {
  if (utilisateur === null || utilisateur.formule !== "premium") return false;
  if (utilisateur.fin_at === null) return true;
  const fin =
    utilisateur.fin_at instanceof Date ? utilisateur.fin_at : new Date(utilisateur.fin_at);
  if (Number.isNaN(fin.getTime())) return false;
  return fin.getTime() > Date.now();
}

export type MotifOuverture = "premium" | "course passee" | "vitrine";

export type Decision = {
  ouvert: boolean;
  motif: MotifOuverture | null;
};

export function deciderDossier(
  course: { id: number; date_course: string; arrivee_definitive: boolean },
  utilisateur: Utilisateur | null,
  vitrines: number[],
): Decision {
  if (estPremium(utilisateur)) return { ouvert: true, motif: "premium" };
  if (course.arrivee_definitive || course.date_course < aujourdhuiParis()) {
    return { ouvert: true, motif: "course passee" };
  }
  if (vitrines.includes(course.id)) return { ouvert: true, motif: "vitrine" };
  return { ouvert: false, motif: null };
}

export function libelleMotif(motif: MotifOuverture | null): string {
  if (motif === "premium") return "inclus dans ton abonnement";
  if (motif === "vitrine") return "course offerte aujourd'hui";
  if (motif === "course passee") return "course déjà courue, dossier consultable";
  return "";
}
