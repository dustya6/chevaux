import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

import { query } from "./db";
import { limiterSessions, limiteAtteinte, noterTentative, purger } from "./securite";

export const COOKIE_SESSION = "chevaux_session";
const DUREE_SESSION_JOURS = 30;
const DUREE_CODE_MINUTES = 20;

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

export type ResultatDemandeCode =
  | { statut: "envoye"; code: string | null }
  | { statut: "trop_recent"; code: null }
  | { statut: "trop_de_requetes"; code: null }
  | { statut: "email_invalide"; code: null };

function codeAleatoire(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

function empreinteCode(code: string): string {
  const sel = randomBytes(16).toString("hex");
  return `${sel}:${scryptSync(code, sel, 32).toString("hex")}`;
}

function codeCorrespond(code: string, empreinte: string): boolean {
  const [sel, attendu] = empreinte.split(":");
  if (!sel || !attendu) return false;
  const calcule = scryptSync(code, sel, 32);
  const reference = Buffer.from(attendu, "hex");
  if (reference.length !== calcule.length) return false;
  return timingSafeEqual(calcule, reference);
}

export async function demanderCode(emailSaisi: string): Promise<ResultatDemandeCode> {
  const email = normaliserEmail(emailSaisi);
  if (email === null) return { statut: "email_invalide", code: null };

  if (await limiteAtteinte("code", { maximum: 5, fenetreMinutes: 15 })) {
    return { statut: "trop_de_requetes", code: null };
  }
  await noterTentative("code");

  const recents = await query<{ compte: number }>(
    `select count(*)::int as compte from jetons_connexion
     where email = $1 and utilise_at is null and expire_at > now()
       and cree_le > now() - make_interval(mins => 1)`,
    [email],
  );
  if ((recents[0]?.compte ?? 0) > 0) return { statut: "trop_recent", code: null };

  const code = codeAleatoire();
  await query(
    `insert into jetons_connexion (jeton_hache, email, expire_at)
     values ($1, $2, now() + make_interval(mins => $3))`,
    [empreinteCode(code), email, DUREE_CODE_MINUTES],
  );

  const envoi = await envoyerCode(email, code);
  const affichable = envoi === "journal" && (await modeMaquette());
  return { statut: "envoye", code: affichable ? code : null };
}

export type ResultatCode = { statut: "ok"; premier: boolean } | { statut: "refus" };

export async function verifierCode(
  emailSaisi: string,
  codeSaisi: string,
): Promise<ResultatCode> {
  const email = normaliserEmail(emailSaisi);
  const code = codeSaisi.replace(/\s/g, "");
  if (email === null || !/^\d{6}$/.test(code)) return { statut: "refus" };

  const candidats = await query<{ jeton_hache: string }>(
    `select jeton_hache from jetons_connexion
     where email = $1 and utilise_at is null and expire_at > now()
     order by cree_le desc
     limit 5`,
    [email],
  );
  for (const candidat of candidats) {
    if (!codeCorrespond(code, candidat.jeton_hache)) continue;
    const consommes = await query<{ email: string }>(
      `update jetons_connexion set utilise_at = now()
       where jeton_hache = $1 and utilise_at is null and expire_at > now()
       returning email`,
      [candidat.jeton_hache],
    );
    if (consommes.length === 0) return { statut: "refus" };
    const utilisateurId = await ouvrirSession(consommes[0].email);
    return { statut: "ok", premier: !(await aUnMotDePasse(utilisateurId)) };
  }
  return { statut: "refus" };
}

async function ouvrirSession(email: string): Promise<number> {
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
  return utilisateurId;
}

export async function deconnecter(): Promise<void> {
  const magasin = await cookies();
  const jeton = magasin.get(COOKIE_SESSION)?.value;
  if (jeton) {
    await query(`delete from sessions where jeton_hache = $1`, [hacher(jeton)]);
  }
  magasin.delete(COOKIE_SESSION);
}

export const MOT_DE_PASSE_MINIMUM = 10;

const PARAMETRES_SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function empreindreMotDePasse(motDePasse: string): string {
  const sel = randomBytes(16).toString("hex");
  const empreinte = scryptSync(motDePasse, sel, 32, PARAMETRES_SCRYPT).toString("hex");
  return `scrypt$${PARAMETRES_SCRYPT.N}$${PARAMETRES_SCRYPT.r}$${PARAMETRES_SCRYPT.p}$${sel}$${empreinte}`;
}

function motDePasseCorrespond(empreinte: string, motDePasse: string): boolean {
  const morceaux = empreinte.split("$");
  if (morceaux.length !== 6 || morceaux[0] !== "scrypt") return false;
  const [, n, r, p, sel, attendu] = morceaux;
  const calcule = scryptSync(motDePasse, sel, 32, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: PARAMETRES_SCRYPT.maxmem,
  });
  const reference = Buffer.from(attendu, "hex");
  if (reference.length !== calcule.length) return false;
  return timingSafeEqual(calcule, reference);
}

export async function aUnMotDePasse(utilisateurId: number): Promise<boolean> {
  const lignes = await query<{ present: boolean }>(
    `select mot_de_passe_hache is not null as present from utilisateurs where id = $1`,
    [utilisateurId],
  );
  return lignes[0]?.present === true;
}

async function enregistrerMotDePasse(
  utilisateurId: number,
  motDePasse: string,
): Promise<void> {
  await query(
    `update utilisateurs
     set mot_de_passe_hache = $1, mot_de_passe_maj_at = now()
     where id = $2`,
    [empreindreMotDePasse(motDePasse), utilisateurId],
  );
}

export async function connecterParMotDePasse(
  emailSaisi: string,
  motDePasse: string,
): Promise<boolean> {
  const email = normaliserEmail(emailSaisi);
  if (email === null || motDePasse.length === 0) return false;

  const lignes = await query<{ mot_de_passe_hache: string | null }>(
    `select mot_de_passe_hache from utilisateurs where email = $1`,
    [email],
  );
  const empreinte = lignes[0]?.mot_de_passe_hache ?? null;
  if (empreinte === null) {
    scryptSync(motDePasse, "empreinte-absente", 32, PARAMETRES_SCRYPT);
    return false;
  }
  if (!motDePasseCorrespond(empreinte, motDePasse)) return false;

  await ouvrirSession(email);
  return true;
}

export async function changerMotDePasse(
  utilisateurId: number,
  actuel: string,
  nouveau: string,
): Promise<"ok" | "actuel_faux" | "trop_court"> {
  if (nouveau.length < MOT_DE_PASSE_MINIMUM) return "trop_court";

  const lignes = await query<{ mot_de_passe_hache: string | null }>(
    `select mot_de_passe_hache from utilisateurs where id = $1`,
    [utilisateurId],
  );
  const empreinte = lignes[0]?.mot_de_passe_hache ?? null;
  if (empreinte !== null && !motDePasseCorrespond(empreinte, actuel)) {
    return "actuel_faux";
  }

  await enregistrerMotDePasse(utilisateurId, nouveau);
  return "ok";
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

export async function envoyerCode(
  email: string,
  code: string,
): Promise<"envoye" | "journal"> {
  const expediteur = process.env.MAIL_EXPEDITEUR;
  const cleBrevo = process.env.BREVO_API_KEY;
  const cleResend = process.env.RESEND_API_KEY;

  if (!expediteur || (!cleBrevo && !cleResend)) {
    console.log(`[connexion] code pour ${email} : ${code}`);
    return "journal";
  }

  const sujet = "Ton code de connexion";
  const texte = [
    `Ton code de connexion est : ${code}`,
    "",
    `Saisis-le sur ${await baseUrl()}/connexion`,
    `Il est valable ${DUREE_CODE_MINUTES} minutes et ne sert qu'une seule fois.`,
    "",
    "Si tu n'as pas demandé ce code, ignore ce message.",
  ].join("\n");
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
