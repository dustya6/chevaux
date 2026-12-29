import { createHash } from "node:crypto";

import { query } from "./db";

export type ResultatCodeCadeau =
  | { statut: "ok"; jours: number; finAt: string | null }
  | { statut: "inconnu" }
  | { statut: "deja_utilise" }
  | { statut: "expire" };

export function normaliserCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hacherCode(code: string): string {
  return createHash("sha256").update(normaliserCode(code), "utf8").digest("hex");
}

export function formeCodeValable(code: string): boolean {
  const normalise = normaliserCode(code);
  return normalise.length >= 8 && normalise.length <= 32;
}

export async function utiliserCodeCadeau(
  utilisateurId: number,
  code: string,
): Promise<ResultatCodeCadeau> {
  if (!formeCodeValable(code)) return { statut: "inconnu" };

  const lignes = await query<{ duree_jours: number }>(
    `with code as (
       update codes_cadeaux
       set utilise_le = now(), utilisateur_id = $2
       where code_hache = $1
         and utilise_le is null
         and (expire_le is null or expire_le > now())
       returning duree_jours
     ), abonnement as (
       insert into abonnements (utilisateur_id, formule, origine, debut_at, fin_at, maj_at)
       select $2, 'premium', 'code_cadeau', now(),
              now() + make_interval(days => code.duree_jours), now()
       from code
       on conflict (utilisateur_id) do update
       set formule = 'premium',
           origine = 'code_cadeau',
           debut_at = now(),
           fin_at = greatest(coalesce(abonnements.fin_at, now()), now())
                    + make_interval(days => (select duree_jours from code)),
           maj_at = now()
       returning formule
     )
     select (select duree_jours from code) as duree_jours,
            (select count(*) from abonnement)::int as abonnes`,
    [hacherCode(code), utilisateurId],
  );

  const duree = lignes[0]?.duree_jours ?? null;
  if (duree === null) {
    const etat = await query<{ utilise: boolean; expire: boolean }>(
      `select utilise_le is not null as utilise,
              (expire_le is not null and expire_le <= now()) as expire
       from codes_cadeaux
       where code_hache = $1`,
      [hacherCode(code)],
    );
    if (etat.length === 0) return { statut: "inconnu" };
    if (etat[0].utilise) return { statut: "deja_utilise" };
    return { statut: "expire" };
  }

  const fin = await query<{ fin_at: string | null }>(
    `select fin_at::text as fin_at from abonnements where utilisateur_id = $1`,
    [utilisateurId],
  );
  return { statut: "ok", jours: duree, finAt: fin[0]?.fin_at ?? null };
}

export function libelleDuree(jours: number): string {
  if (jours === 1) return "1 jour";
  if (jours % 365 === 0) {
    const annees = jours / 365;
    return `${annees} an${annees > 1 ? "s" : ""}`;
  }
  if (jours % 30 === 0) {
    const mois = jours / 30;
    return `${mois} mois`;
  }
  return `${jours} jours`;
}
