import Link from "next/link";

import { utilisateurCourant } from "@/lib/auth";
import { estPremium, PRIX, VITRINES_PAR_JOUR } from "@/lib/premium";

export const dynamic = "force-dynamic";

const INCLUS = [
  "Les pronostics de toutes les courses du jour et de demain.",
  "Le dossier de course : mouvements de cotes depuis l'ouverture, forme de chaque partant, rendement à la distance, sur l'hippodrome et avec le driver.",
  "Le comparateur de deux à cinq chevaux, avec l'analyse automatique.",
  "Les statistiques : classements, victoires par distance et par hippodrome, impact du déferrage.",
  "Les fiches des drivers, jockeys et entraîneurs.",
  "Les chiffres détaillés de chaque fiche cheval : taux, courbe, ventilations.",
];

const LIBRE = [
  "Le programme des courses du jour et de demain : réunions, horaires, distances, allocations.",
  "Les partants, les cotes et les arrivées officielles.",
  "La recherche d'un cheval par son nom.",
  `Le dossier de ${VITRINES_PAR_JOUR} courses offertes chaque jour, choisies parmi les mieux dotées.`,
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
            Le programme reste gratuit. L&apos;analyse, les pronostics, les statistiques et le
            comparateur sont réservés aux abonnés.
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
