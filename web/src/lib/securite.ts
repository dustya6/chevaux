import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { query } from "./db";

const SEL = process.env.IP_SALT ?? "chevaux-local";

export type Limite = {
  maximum: number;
  fenetreMinutes: number;
};

export async function ipHachee(): Promise<string> {
  const entetes = await headers();
  const transmise = entetes.get("x-forwarded-for");
  const valeurs = (transmise ?? entetes.get("x-real-ip") ?? "")
    .split(",")
    .map((valeur) => valeur.trim())
    .filter((valeur) => valeur.length > 0);
  const ip = valeurs.length > 0 ? valeurs[valeurs.length - 1] : "inconnue";
  return createHash("sha256").update(`${SEL}:${ip}`).digest("hex").slice(0, 32);
}

export async function limiteAtteinte(action: string, limite: Limite): Promise<boolean> {
  try {
    const ip = await ipHachee();
    const lignes = await query<{ compte: number }>(
      `select count(*)::int as compte from tentatives
       where action = $1 and ip_hache = $2
         and cree_le > now() - make_interval(mins => $3)`,
      [action, ip, limite.fenetreMinutes],
    );
    return (lignes[0]?.compte ?? 0) >= limite.maximum;
  } catch {
    return false;
  }
}

export async function noterTentative(action: string): Promise<void> {
  try {
    const ip = await ipHachee();
    await query(`insert into tentatives (action, ip_hache) values ($1, $2)`, [action, ip]);
  } catch {
    return;
  }
}

export async function purger(): Promise<void> {
  try {
    await query(`delete from tentatives where cree_le < now() - interval '7 days'`);
    await query(`delete from sessions where expire_at < now() - interval '7 days'`);
    await query(`delete from jetons_connexion where expire_at < now() - interval '7 days'`);
  } catch {
    return;
  }
}

export async function limiterSessions(utilisateurId: number, garder = 3): Promise<void> {
  try {
    await query(
      `delete from sessions where jeton_hache in (
         select jeton_hache from sessions
         where utilisateur_id = $1
         order by cree_le desc
         offset $2
       )`,
      [utilisateurId, garder],
    );
  } catch {
    return;
  }
}
