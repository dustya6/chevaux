import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";

import { query } from "./db";
import { limiterSessions, limiteAtteinte, noterTentative, purger } from "./securite";

export const COOKIE_SESSION = "chevaux_session";
const DUREE_SESSION_JOURS = 30;
const DUREE_JETON_MINUTES = 20;

export type Utilisateur = {
  id: number;
  email: string;
  role: string;
  formule: "gratuit" | "premium";
  fin_at: string | Date | null;
};

function hacher(jeton: string): string {
  return createHash("sha256").update(jeton).digest("hex");
}

function jetonAleatoire(): string {
  return randomBytes(32).toString("hex");
}

export function normaliserEmail(email: string): string | null {
  const propre = email.trim().toLowerCase();
  if (propre.length < 5 || propre.length > 190) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(propre)) return null;
  return propre;
}

export async function utilisateurCourant(): Promise<Utilisateur | null> {
  const magasin = await cookies();
  const jeton = magasin.get(COOKIE_SESSION)?.value;
  if (!jeton) return null;
  try {
    const lignes = await query<Utilisateur>(
      `select u.id::int as id, u.email, u.role,
              coalesce(a.formule, 'gratuit') as formule,
              a.fin_at
       from sessions s
       join utilisateurs u on u.id = s.utilisateur_id
       left join abonnements a on a.utilisateur_id = u.id
       where s.jeton_hache = $1 and s.expire_at > now()`,
      [hacher(jeton)],
    );
    return lignes[0] ?? null;
  } catch {
    return null;
  }
}

export type ResultatDemandeLien =
  | { statut: "envoye"; jeton: string | null }
  | { statut: "trop_recent"; jeton: null }
  | { statut: "trop_de_requetes"; jeton: null }
  | { statut: "email_invalide"; jeton: null };

export async function demanderLien(emailSaisi: string): Promise<ResultatDemandeLien> {
  const email = normaliserEmail(emailSaisi);
  if (email === null) return { statut: "email_invalide", jeton: null };

  if (await limiteAtteinte("lien", { maximum: 5, fenetreMinutes: 15 })) {
    return { statut: "trop_de_requetes", jeton: null };
  }
  await noterTentative("lien");

  const recents = await query<{ compte: number }>(
    `select count(*)::int as compte from jetons_connexion
     where email = $1 and utilise_at is null and expire_at > now()
       and cree_le > now() - make_interval(mins => 1)`,
    [email],
  );
  if ((recents[0]?.compte ?? 0) > 0) return { statut: "trop_recent", jeton: null };

  const jeton = jetonAleatoire();
  await query(
    `insert into jetons_connexion (jeton_hache, email, expire_at)
     values ($1, $2, now() + make_interval(mins => $3))`,
    [hacher(jeton), email, DUREE_JETON_MINUTES],
  );

  const lien = `${await baseUrl()}/connexion/verifier?jeton=${jeton}`;
  const envoi = await envoyerLienMagique(email, lien);
  const affichable = envoi === "journal" && (await modeMaquette());
  return { statut: "envoye", jeton: affichable ? jeton : null };
}

export async function consommerJeton(jeton: string): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/.test(jeton)) return false;
  const utilises = await query<{ email: string }>(
    `update jetons_connexion set utilise_at = now()
     where jeton_hache = $1 and utilise_at is null and expire_at > now()
     returning email`,
    [hacher(jeton)],
  );
  if (utilises.length === 0) return false;

  const email = utilises[0].email;
  const comptes = await query<{ id: number }>(
    `insert into utilisateurs (email) values ($1)
     on conflict (email) do update set derniere_connexion_at = now()
     returning id::int as id`,
    [email],
  );
  const utilisateurId = comptes[0].id;
  await query(
    `insert into abonnements (utilisateur_id, formule) values ($1, 'gratuit')
     on conflict (utilisateur_id) do nothing`,
    [utilisateurId],
  );

  const jetonSession = jetonAleatoire();
  await query(
    `insert into sessions (jeton_hache, utilisateur_id, expire_at)
     values ($1, $2, now() + make_interval(days => $3))`,
    [hacher(jetonSession), utilisateurId, DUREE_SESSION_JOURS],
  );

  await limiterSessions(utilisateurId);
  await purger();

  const magasin = await cookies();
  magasin.set(COOKIE_SESSION, jetonSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: await estHttps(),
    path: "/",
    maxAge: DUREE_SESSION_JOURS * 24 * 3600,
  });
  return true;
}

export async function deconnecter(): Promise<void> {
  const magasin = await cookies();
  const jeton = magasin.get(COOKIE_SESSION)?.value;
  if (jeton) {
    await query(`delete from sessions where jeton_hache = $1`, [hacher(jeton)]);
  }
  magasin.delete(COOKIE_SESSION);
}

async function estHttps(): Promise<boolean> {
  const entetes = await headers();
  const protocole = entetes.get("x-forwarded-proto") ?? "http";
  return protocole.split(",")[0].trim() === "https";
}

async function baseUrl(): Promise<string> {
  const configuree = process.env.APP_URL;
  if (configuree) return configuree.replace(/\/+$/, "");
  const entetes = await headers();
  const hote = entetes.get("x-forwarded-host") ?? entetes.get("host") ?? "localhost:3000";
  const protocole = entetes.get("x-forwarded-proto") ?? "http";
  return `${protocole}://${hote}`;
}

function parseExpediteur(brut: string): { nom: string; email: string } {
  const correspondance = brut.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (correspondance) {
    const nom = correspondance[1].replace(/^"|"$/g, "").trim();
    return { nom: nom.length > 0 ? nom : "Chevaux", email: correspondance[2].trim() };
  }
  return { nom: "Chevaux", email: brut.trim() };
}

export async function envoyerLienMagique(
  email: string,
  lien: string,
): Promise<"envoye" | "journal"> {
  const expediteur = process.env.MAIL_EXPEDITEUR;
  const cleBrevo = process.env.BREVO_API_KEY;
  const cleResend = process.env.RESEND_API_KEY;

  if (!expediteur || (!cleBrevo && !cleResend)) {
    console.log(`[connexion] lien magique pour ${email} : ${lien}`);
    return "journal";
  }

  const sujet = "Ton lien de connexion";
  const texte = `Clique sur ce lien pour te connecter (valable ${DUREE_JETON_MINUTES} minutes) :\n${lien}`;
  const { nom, email: adresseExpediteur } = parseExpediteur(expediteur);

  try {
    let reponse: Response;
    if (cleBrevo) {
      reponse = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": cleBrevo,
          "Content-Type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: nom, email: adresseExpediteur },
          to: [{ email }],
          subject: sujet,
          textContent: texte,
        }),
      });
    } else {
      reponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cleResend}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: expediteur,
          to: email,
          subject: sujet,
          text: texte,
        }),
      });
    }

    if (!reponse.ok) {
      console.log(
        `[connexion] envoi refuse (${reponse.status}) pour ${email} : ${await reponse.text()}`,
      );
      return "journal";
    }
    return "envoye";
  } catch (erreur) {
    console.log(`[connexion] envoi impossible pour ${email} : ${String(erreur)}`);
    return "journal";
  }
}

export async function modeMaquette(): Promise<boolean> {
  const expediteur = process.env.MAIL_EXPEDITEUR;
  const fournisseur = process.env.BREVO_API_KEY || process.env.RESEND_API_KEY;
  return !expediteur || !fournisseur;
}

export async function simulationAbonnement(): Promise<boolean> {
  if (process.env.PREMIUM_SIMULATION === "1") return true;
  return modeMaquette();
}
