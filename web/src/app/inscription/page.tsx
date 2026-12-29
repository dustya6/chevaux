import Link from "next/link";
import { redirect } from "next/navigation";

import { modeMaquette, utilisateurCourant } from "@/lib/auth";
import { demanderCodeAction, verifierCodeAction } from "./actions";

export const dynamic = "force-dynamic";

const ADRESSE_VALABLE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default async function InscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{
    erreur?: string;
    envoye?: string;
    recent?: string;
    maquette?: string;
    email?: string;
    motif?: string;
  }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur) redirect("/compte");

  const maquette = await modeMaquette();
  const oubli = params.motif === "oubli";
  const email = params.email && ADRESSE_VALABLE.test(params.email) ? params.email : null;
  const saisie =
    email !== null &&
    (params.envoye === "1" || params.erreur === "code" || params.erreur === "limite");
  const codeAffiche =
    params.maquette && /^\d{6}$/.test(params.maquette) ? params.maquette : null;
  const motif = oubli ? "&motif=oubli" : "";

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">{oubli ? "Mot de passe oublié" : "Créer un compte"}</p>
          <h1>{saisie ? "Saisir son code" : oubli ? "Recevoir un code" : "Créer un compte"}</h1>
          <p className="muted small">
            {saisie
              ? "Recopie les six chiffres reçus par email. Ils prouvent que l'adresse t'appartient."
              : oubli
                ? "On t'envoie un code pour vérifier ton adresse, puis tu choisis un nouveau mot de passe."
                : "Un code à six chiffres vérifie que l'adresse t'appartient. Tu choisis ensuite ton mot de passe."}
          </p>
        </div>
      </div>

      <div className="auth-cadre">
        <div className="card">
          {params.erreur === "email" ? (
            <p className="notice notice--erreur">
              Cette adresse ne semble pas valide. Vérifie-la et recommence.
            </p>
          ) : null}

          {params.erreur === "limite" ? (
            <p className="notice notice--erreur">
              Trop de tentatives depuis cet appareil. Patiente un quart d&apos;heure avant de
              réessayer.
            </p>
          ) : null}

          {params.erreur === "serveur" ? (
            <p className="notice notice--erreur">
              La demande n&apos;a pas pu être enregistrée. La base n&apos;est peut-être pas encore
              initialisée : réessaie dans une minute.
            </p>
          ) : null}

          {params.erreur === "code" ? (
            <p className="notice notice--erreur">
              Ce code n&apos;est pas le bon, ou il a expiré. Vérifie les six chiffres du dernier
              message reçu, ou demandes-en un nouveau.
            </p>
          ) : null}

          {maquette && codeAffiche ? (
            <div className="notice notice--maquette">
              <p>
                <strong>Mode maquette.</strong> Aucun service d&apos;email n&apos;est configuré :
                le code s&apos;affiche ici au lieu d&apos;être envoyé. En production, il part par
                email et cet encadré disparaît.
              </p>
              <p className="mono code-maquette">{codeAffiche}</p>
            </div>
          ) : null}

          {saisie ? (
            <>
              <form action={verifierCodeAction} className="auth-form">
                <input type="hidden" name="email" value={email} />
                <label htmlFor="code">Ton code à six chiffres</label>
                <input
                  id="code"
                  name="code"
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="123456"
                  className="input input-code"
                  autoFocus
                />
                <button type="submit" className="button">
                  Valider mon code
                </button>
              </form>

              <div className="renvoi">
                <p className="small muted">
                  Code envoyé à <strong>{email}</strong>. Il est valable vingt minutes et ne sert
                  qu&apos;une fois.
                  {params.recent === "1"
                    ? " Un code vient déjà d'être demandé : attends une minute avant d'en redemander un."
                    : null}
                </p>
                <form action={demanderCodeAction}>
                  <input type="hidden" name="email" value={email} />
                  {motif ? <input type="hidden" name="motif" value="oubli" /> : null}
                  <button type="submit" className="button ghost">
                    Renvoyer un code
                  </button>
                </form>
                <p className="small">
                  <Link href={`/inscription?motif=${oubli ? "oubli" : "creation"}`}>
                    Utiliser une autre adresse
                  </Link>
                </p>
              </div>
            </>
          ) : (
            <form action={demanderCodeAction} className="auth-form">
              <input type="hidden" name="motif" value={oubli ? "oubli" : "creation"} />
              <label htmlFor="email">Ton adresse email</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="prenom@exemple.fr"
                className="input"
              />
              <button type="submit" className="button">
                Recevoir mon code
              </button>
            </form>
          )}

          <div className="renvoi">
            <p className="small">
              Déjà un compte ? <Link href="/connexion">Se connecter</Link>
            </p>
          </div>

          <p className="provenance">
            Aucune donnée n&apos;est revendue. Ton adresse sert uniquement à te connecter et à
            t&apos;écrire au sujet de ton abonnement.
          </p>
        </div>

        <div className="card">
          <h2>Ce que donne un compte</h2>
          <ul className="liste-simple">
            <li>Le dossier complet des deux courses offertes chaque jour.</li>
            <li>Le dossier de toutes les courses passées, sans limite.</li>
            <li>Avec l&apos;abonnement, le dossier de toutes les courses du jour et de demain.</li>
          </ul>
          <p>
            <Link href="/premium" className="button ghost">
              Voir la formule Premium
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
