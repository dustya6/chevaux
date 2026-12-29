import Link from "next/link";
import { redirect } from "next/navigation";

import { utilisateurCourant } from "@/lib/auth";
import { libelleDuree } from "@/lib/cadeaux";
import { formatMoment } from "@/lib/format";
import { estPremium } from "@/lib/premium";
import {
  codeCadeauAction,
  deconnexionAction,
  supprimerCompteAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function ComptePage({
  searchParams,
}: {
  searchParams: Promise<{
    bienvenue?: string;
    erreur?: string;
    motdepasse?: string;
    cadeau?: string;
  }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  const premium = estPremium(utilisateur);
  const joursCadeau = params.cadeau ? Number.parseInt(params.cadeau, 10) : null;

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Mon compte</p>
          <h1>{utilisateur.email}</h1>
          <p className="muted small">
            Formule actuelle :{" "}
            <strong>{premium ? "Premium" : "Gratuit"}</strong>
            {premium && utilisateur.fin_at ? ` · jusqu'au ${formatMoment(utilisateur.fin_at)}` : ""}
          </p>
        </div>
        <form action={deconnexionAction}>
          <button type="submit" className="button ghost">
            Se déconnecter
          </button>
        </form>
      </div>

      {params.bienvenue === "1" ? (
        <div className="notice" style={{ marginBottom: 18 }}>
          Te voilà connecté. Ta session reste ouverte trente jours sur cet appareil.
        </div>
      ) : null}

      {params.motdepasse === "change" ? (
        <div className="notice" style={{ marginBottom: 18 }}>
          Ton mot de passe est enregistré. La prochaine fois, tu te connecteras avec ton adresse et
          ce mot de passe.
        </div>
      ) : null}

      {joursCadeau !== null && Number.isFinite(joursCadeau) && joursCadeau > 0 ? (
        <div className="notice" style={{ marginBottom: 18 }}>
          <strong>Code cadeau activé.</strong> Ton accès Premium est prolongé de{" "}
          {libelleDuree(joursCadeau)}
          {premium && utilisateur.fin_at
            ? `, jusqu'au ${formatMoment(utilisateur.fin_at)}`
            : ""}
          . Toutes les pages réservées sont ouvertes.
        </div>
      ) : null}

      <div className="grid cols-2">
        <div className="card">
          <h2>Ton accès</h2>
          <ul className="liste-simple">
            <li>
              Programme, partants, cotes, arrivées et recherche : <strong>toujours ouvert</strong>.
            </li>
            <li>
              Dossier des <strong>deux courses offertes</strong> chaque jour : ouvert.
            </li>
            <li>
              Pronostics, dossier de course, comparateur, statistiques et fiches
              professionnelles :{" "}
              <strong>{premium ? "ouverts" : "réservés au Premium"}</strong>.
            </li>
          </ul>
          {premium ? null : (
            <p className="small muted">
              L&apos;accès Premium ne s&apos;achète pas en ligne : il s&apos;ouvre avec un code
              cadeau.
            </p>
          )}
        </div>

        <div className="card">
          <h2>Code cadeau</h2>
          <p className="muted small">
            Saisis le code qu&apos;on t&apos;a remis pour ouvrir le Premium pendant 5 jours, 1 mois,
            1 an ou plus. Un code ne sert qu&apos;une fois ; plusieurs codes s&apos;additionnent.
          </p>

          {params.erreur === "cadeau-inconnu" ? (
            <p className="notice notice--erreur">
              Ce code n&apos;existe pas. Vérifie les caractères, sans espace superflu.
            </p>
          ) : null}

          {params.erreur === "cadeau-utilise" ? (
            <p className="notice notice--erreur">
              Ce code a déjà été utilisé. Chaque code ne sert qu&apos;une seule fois.
            </p>
          ) : null}

          {params.erreur === "cadeau-expire" ? (
            <p className="notice notice--erreur">
              Ce code a dépassé sa date limite d&apos;utilisation.
            </p>
          ) : null}

          {params.erreur === "cadeau-limite" ? (
            <p className="notice notice--erreur">
              Trop de tentatives depuis cet appareil. Patiente un quart d&apos;heure.
            </p>
          ) : null}

          {params.erreur === "cadeau-serveur" ? (
            <p className="notice notice--erreur">
              L&apos;activation n&apos;a pas abouti. Réessaie dans une minute.
            </p>
          ) : null}

          <form action={codeCadeauAction} className="auth-form">
            <label htmlFor="code">Ton code</label>
            <input
              id="code"
              name="code"
              type="text"
              required
              autoComplete="off"
              spellCheck={false}
              placeholder="XXXX-XXXX-XXXX"
              className="input input-code"
            />
            <button type="submit" className="button">
              Activer mon code
            </button>
          </form>

          <p className="small muted">
            Aucun paiement, aucune carte bancaire : l&apos;accès s&apos;arrête tout seul à la date
            indiquée, sans reconduction.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Mot de passe</h2>
        <p className="muted small">
          Ton mot de passe protège l&apos;accès à ton compte. Il est stocké sous forme
          d&apos;empreinte, jamais en clair : personne ne peut le lire, pas même nous.
        </p>
        <p>
          <Link href="/mot-de-passe" className="button ghost">
            Changer mon mot de passe
          </Link>
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Données personnelles</h2>
        <p className="muted small">
          Ton adresse email, l&apos;empreinte de ton mot de passe (jamais le mot de passe
          lui-même), la date de ta dernière connexion et le statut de ton abonnement. Aucune autre
          donnée personnelle, aucun cookie publicitaire. Les adresses IP des tentatives de
          connexion sont hachées et effacées au bout de sept jours.
        </p>
      </div>

      {params.erreur === "confirmation" ? (
        <p className="notice notice--erreur" style={{ marginTop: 16 }}>
          Coche la case de confirmation avant de supprimer le compte.
        </p>
      ) : null}

      {params.erreur === "suppression" ? (
        <p className="notice notice--erreur" style={{ marginTop: 16 }}>
          La suppression n&apos;a pas abouti. Réessaie dans un instant.
        </p>
      ) : null}

      <div className="card card-danger" style={{ marginTop: 20 }}>
        <h2>Supprimer mon compte</h2>
        <p className="muted small">
          Cette action supprime immédiatement ton adresse email, ton mot de passe, ton abonnement,
          tes sessions et tes codes de connexion. Elle est définitive : le même email pourra rouvrir
          un compte vierge plus tard, mais rien de l&apos;ancien ne sera conservé.
        </p>
        <form action={supprimerCompteAction} className="auth-form">
          <label className="case">
            <input type="checkbox" name="confirmation" value="oui" required />
            <span>Je comprends que la suppression est définitive.</span>
          </label>
          <button type="submit" className="button danger">
            Supprimer définitivement mon compte
          </button>
        </form>
      </div>
    </div>
  );
}
