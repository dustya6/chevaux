import Link from "next/link";
import { redirect } from "next/navigation";

import { simulationAbonnement, utilisateurCourant } from "@/lib/auth";
import { formatMoment } from "@/lib/format";
import { estPremium, PRIX } from "@/lib/premium";
import {
  activerPremiumAction,
  deconnexionAction,
  revenirGratuitAction,
  supprimerCompteAction,
} from "./actions";

export const dynamic = "force-dynamic";

export default async function ComptePage({
  searchParams,
}: {
  searchParams: Promise<{ bienvenue?: string; erreur?: string; motdepasse?: string }>;
}) {
  const params = await searchParams;
  const utilisateur = await utilisateurCourant();
  if (utilisateur === null) redirect("/connexion");

  const maquette = await simulationAbonnement();
  const premium = estPremium(utilisateur);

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
            <p>
              <Link href="/premium" className="button">
                Passer au Premium · {PRIX.mensuel.toFixed(2).replace(".", ",")} € / mois
              </Link>
            </p>
          )}
        </div>

        <div className="card">
          <h2>Abonnement</h2>
          {maquette ? (
            <>
              <p className="notice notice--maquette">
                <strong>Paiement non branché.</strong> Ce bouton simule l&apos;abonnement pour
                vérifier ce que voit un abonné. Il disparaîtra le jour où Stripe sera actif.
              </p>
              <div className="actions-ligne">
                {premium ? (
                  <form action={revenirGratuitAction}>
                    <button type="submit" className="button ghost">
                      Repasser en gratuit
                    </button>
                  </form>
                ) : (
                  <form action={activerPremiumAction}>
                    <button type="submit" className="button">
                      Simuler l&apos;abonnement Premium
                    </button>
                  </form>
                )}
              </div>
              <p className="small muted">
                Formule commerciale prévue : {PRIX.mensuel.toFixed(2).replace(".", ",")} € par mois,
                ou {PRIX.annuel.toFixed(0)} € par an.
              </p>
            </>
          ) : (
            <p className="muted small">
              Ton abonnement se gère depuis cette page une fois le paiement activé. Aucun
              prélèvement n&apos;est en cours aujourd&apos;hui.
            </p>
          )}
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
