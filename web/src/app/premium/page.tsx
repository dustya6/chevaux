import Link from "next/link";

import { utilisateurCourant } from "@/lib/auth";
import { estPremium, PRIX, VITRINES_PAR_JOUR } from "@/lib/premium";

export const dynamic = "force-dynamic";

const INCLUS = [
  "Le dossier complet de toutes les courses du jour, dès la publication du programme.",
  "Le dossier des courses de demain, pour préparer la veille.",
  "Mouvements de cotes : ouverture, dernière valeur, minimum et maximum atteints.",
  "Forme de chaque partant : ses cinq dernières places, disqualifications comprises.",
  "Rendement à la distance du jour, sur cet hippodrome, avec ce driver.",
];

const LIBRE = [
  `Le dossier de ${VITRINES_PAR_JOUR} courses offertes chaque jour, choisies parmi les mieux dotées.`,
  "Le dossier de toutes les courses déjà courues, sans limite.",
  "Le programme, les partants, les cotes, les arrivées et les statistiques du site.",
  "La performance mesurée du modèle face au marché : elle reste publique, toujours.",
];

export default async function PremiumPage() {
  const utilisateur = await utilisateurCourant();
  const premium = estPremium(utilisateur);

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Premium</p>
          <h1>Le dossier de chaque course, avant le départ</h1>
          <p className="muted small">
            Ce que le PMU ne donne pas : l&apos;argent qui arrive sur un cheval, sa vraie forme, et
            son rendement dans les conditions exactes du jour.
          </p>
        </div>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h2>Gratuit</h2>
          <p className="tarif">0 €</p>
          <ul className="liste-simple">
            {LIBRE.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ul>
        </div>

        <div className="card carte-premium">
          <h2>Premium</h2>
          <p className="tarif">
            {PRIX.mensuel.toFixed(2).replace(".", ",")} € <span className="small muted">/ mois</span>
          </p>
          <p className="muted small">
            ou {PRIX.annuel.toFixed(0)} € par an, deux mois offerts. Sans engagement, résiliable en
            un clic.
          </p>
          <ul className="liste-simple">
            {INCLUS.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ul>
          {premium ? (
            <p>
              <Link href="/compte" className="button ghost">
                Ton abonnement est actif
              </Link>
            </p>
          ) : (
            <p>
              <Link href="/connexion" className="button">
                Créer mon compte
              </Link>
            </p>
          )}
          <p className="small muted">
            Le paiement n&apos;est pas encore ouvert : les abonnements sont simulés pour l&apos;instant.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Ce que ce site ne promet pas</h2>
        <p className="muted small">
          Aucun gain, aucune certitude. Les probabilités affichées sont comparées au marché à chaque
          calcul, et le marché reste le meilleur estimateur mesuré sur les courses déjà courues.
          L&apos;abonnement donne accès à des données et à des outils, pas à des résultats.
        </p>
        <p className="muted small">
          Ce site ne prend ni ne place aucun pari. La consultation de pronostics reste un loisir :
          jouer comporte des risques, endettement, isolement, dépendance.
        </p>
      </div>
    </div>
  );
}
