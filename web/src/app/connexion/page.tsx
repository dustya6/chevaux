import Link from "next/link";
import { redirect } from "next/navigation";

import { modeMaquette, simulationAbonnement, utilisateurCourant } from "@/lib/auth";
import { demanderLienAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{
    erreur?: string;
    envoye?: string;
    recent?: string;
    maquette?: string;
    compte?: string;
  }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur) redirect("/compte");

  const maquette = await modeMaquette();
  const simulation = await simulationAbonnement();
  const jetonAffiche =
    params.maquette && /^[a-f0-9]{64}$/.test(params.maquette) ? params.maquette : null;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Connexion</p>
          <h1>Recevoir son lien</h1>
          <p className="muted small">
            Pas de mot de passe : on t&apos;envoie un lien valable vingt minutes, qui ouvre ta
            session pour trente jours sur cet appareil.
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

          {params.compte === "supprime" ? (
            <p className="notice">
              Ton compte et toutes les données qui y étaient rattachées ont été supprimés. Tu peux
              en rouvrir un à tout moment avec la même adresse.
            </p>
          ) : null}

          {params.erreur === "limite" ? (
            <p className="notice notice--erreur">
              Trop de demandes depuis cet appareil. Patiente un quart d&apos;heure avant de
              réessayer.
            </p>
          ) : null}

          {params.erreur === "serveur" ? (
            <p className="notice notice--erreur">
              La demande n&apos;a pas pu être enregistrée. La base n&apos;est peut-être pas encore
              initialisée : réessaie dans une minute.
            </p>
          ) : null}

          {params.erreur === "lien" ? (
            <p className="notice notice--erreur">
              Ce lien n&apos;est plus valable : il a expiré ou a déjà servi. Demande-en un nouveau.
            </p>
          ) : null}

          {params.envoye === "1" ? (
            <div className="notice">
              <p>
                Si un compte peut être ouvert avec cette adresse, un lien vient d&apos;être envoyé.
                Il est valable vingt minutes.
              </p>
              {params.recent === "1" ? (
                <p className="small muted">
                  Un lien vient déjà d&apos;être demandé : attends une minute avant d&apos;en
                  redemander un.
                </p>
              ) : null}
            </div>
          ) : null}

          {maquette && jetonAffiche ? (
            <div className="notice notice--maquette">
              <p>
                <strong>Mode maquette.</strong> Aucun service d&apos;email n&apos;est configuré :
                le lien s&apos;affiche ici au lieu d&apos;être envoyé. En production, il part par
                email et cette encadré disparaît.
              </p>
              <p className="mono small lien-maquette">
                /connexion/verifier?jeton={jetonAffiche}
              </p>
              <p>
                <a href={`/connexion/verifier?jeton=${jetonAffiche}`} className="button">
                  Ouvrir ma session
                </a>
              </p>
            </div>
          ) : null}

          <form action={demanderLienAction} className="auth-form">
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
              Recevoir mon lien
            </button>
          </form>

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
          {simulation ? (
            <p className="small muted">
              Aucun paiement n&apos;est encore actif : l&apos;abonnement se simule depuis la page
              Mon compte.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
