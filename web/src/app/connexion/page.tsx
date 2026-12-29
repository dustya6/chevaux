import Link from "next/link";
import { redirect } from "next/navigation";

import { simulationAbonnement, utilisateurCourant } from "@/lib/auth";
import { ChampMotDePasse } from "@/components/champ-mot-de-passe";
import { connexionAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{
    erreur?: string;
    compte?: string;
    motdepasse?: string;
    email?: string;
  }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur) redirect("/compte");

  const simulation = await simulationAbonnement();

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Connexion</p>
          <h1>Se connecter</h1>
          <p className="muted small">
            Ton adresse email et ton mot de passe. Ta session reste ouverte trente jours sur cet
            appareil.
          </p>
        </div>
      </div>

      <div className="auth-cadre">
        <div className="card">
          {params.compte === "supprime" ? (
            <p className="notice">
              Ton compte et toutes les données qui y étaient rattachées ont été supprimés. Tu peux
              en rouvrir un à tout moment avec la même adresse.
            </p>
          ) : null}

          {params.motdepasse === "change" ? (
            <p className="notice">Ton mot de passe est enregistré.</p>
          ) : null}

          {params.erreur === "identifiants" ? (
            <p className="notice notice--erreur">
              Adresse ou mot de passe incorrect. Vérifie la saisie, ou utilise « Mot de passe
              oublié » pour en choisir un nouveau.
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
              La connexion n&apos;a pas abouti. La base n&apos;est peut-être pas encore
              initialisée : réessaie dans une minute.
            </p>
          ) : null}

          <form action={connexionAction} className="auth-form">
            <label htmlFor="email">Ton adresse email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={params.email ?? ""}
              placeholder="prenom@exemple.fr"
              className="input"
            />
            <ChampMotDePasse
              id="motdepasse"
              name="motdepasse"
              label="Ton mot de passe"
              autoComplete="current-password"
            />
            <button type="submit" className="button">
              Se connecter
            </button>
          </form>

          <div className="renvoi">
            <p className="small">
              <Link href="/inscription">Créer un compte</Link>
            </p>
            <p className="small muted">
              <Link href="/inscription?motif=oubli">Mot de passe oublié</Link>
              {" · "}
              un code arrive par email pour en choisir un nouveau.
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
