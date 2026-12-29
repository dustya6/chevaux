import Link from "next/link";
import { redirect } from "next/navigation";

import { aUnMotDePasse, MOT_DE_PASSE_MINIMUM, utilisateurCourant } from "@/lib/auth";
import { ChampMotDePasse } from "@/components/champ-mot-de-passe";
import { motDePasseAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function MotDePassePage({
  searchParams,
}: {
  searchParams: Promise<{ premier?: string; erreur?: string }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  const existant = await aUnMotDePasse(utilisateur.id);
  const premier = params.premier === "1" || !existant;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Mon compte</p>
          <h1>{premier ? "Choisir mon mot de passe" : "Changer mon mot de passe"}</h1>
          <p className="muted small">
            {premier
              ? `Ton adresse est vérifiée. Choisis un mot de passe de ${MOT_DE_PASSE_MINIMUM} caractères minimum : il te servira pour tes prochaines connexions, à la place du code.`
              : `Ton mot de passe sert à te connecter avec ton adresse. ${MOT_DE_PASSE_MINIMUM} caractères minimum.`}
          </p>
        </div>
      </div>

      <div className="auth-cadre">
        <div className="card">
          {params.erreur === "actuel" ? (
            <p className="notice notice--erreur">
              Le mot de passe actuel n&apos;est pas le bon.
            </p>
          ) : null}

          {params.erreur === "court" ? (
            <p className="notice notice--erreur">
              Ce mot de passe est trop court : {MOT_DE_PASSE_MINIMUM} caractères minimum.
            </p>
          ) : null}

          {params.erreur === "confirmation" ? (
            <p className="notice notice--erreur">
              Les deux saisies ne sont pas identiques. Recommence.
            </p>
          ) : null}

          {params.erreur === "limite" ? (
            <p className="notice notice--erreur">
              Trop de tentatives depuis cet appareil. Patiente un quart d&apos;heure.
            </p>
          ) : null}

          {params.erreur === "serveur" ? (
            <p className="notice notice--erreur">
              L&apos;enregistrement n&apos;a pas abouti. Réessaie dans une minute.
            </p>
          ) : null}

          <form action={motDePasseAction} className="auth-form">
            {existant ? (
              <ChampMotDePasse
                id="actuel"
                name="actuel"
                label="Ton mot de passe actuel"
                autoComplete="current-password"
              />
            ) : null}

            <ChampMotDePasse
              id="nouveau"
              name="nouveau"
              label="Nouveau mot de passe"
              autoComplete="new-password"
              minLength={MOT_DE_PASSE_MINIMUM}
            />

            <ChampMotDePasse
              id="confirmation"
              name="confirmation"
              label="Répète le mot de passe"
              autoComplete="new-password"
              minLength={MOT_DE_PASSE_MINIMUM}
            />

            <button type="submit" className="button">
              {premier ? "Enregistrer et continuer" : "Enregistrer"}
            </button>
          </form>

          <div className="renvoi">
            <p className="small muted">
              Il est stocké sous forme d&apos;empreinte, jamais en clair : personne, pas même
              l&apos;administrateur du site, ne peut le lire.
            </p>
            <p className="small">
              <Link href="/compte">Retour à mon compte</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
