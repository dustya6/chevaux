import Link from "next/link";

import { utilisateurCourant } from "@/lib/auth";
import { estPremium, VITRINES_PAR_JOUR } from "@/lib/premium";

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

const DUREES = [
  { titre: "5 jours", detail: "pour essayer pendant une semaine de courses" },
  { titre: "1 mois", detail: "la durée la plus courante" },
  { titre: "1 an", detail: "pour suivre une saison entière" },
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
            comparateur s&apos;ouvrent avec un code cadeau.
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
            Par code cadeau <span className="small muted">· aucune CB</span>
          </p>
          <p className="muted small">
            Il n&apos;y a pas de boutique en ligne : l&apos;accès Premium s&apos;ouvre uniquement
            avec un code cadeau, remis par nous ou par un partenaire.
          </p>
          <ul className="liste-simple">
            {INCLUS.map((ligne) => (
              <li key={ligne}>{ligne}</li>
            ))}
          </ul>

          <div className="durees-cadeau">
            {DUREES.map((duree) => (
              <div key={duree.titre} className="duree-cadeau">
                <strong>{duree.titre}</strong>
                <span className="small muted">{duree.detail}</span>
              </div>
            ))}
          </div>

          {premium ? (
            <p>
              <Link href="/compte" className="button ghost">
                Ton accès est actif
              </Link>
            </p>
          ) : (
            <div className="actions-ligne">
              <Link href="/compte" className="button">
                J&apos;ai un code
              </Link>
              <Link href="/inscription" className="button ghost">
                Créer un compte
              </Link>
            </div>
          )}
          <p className="small muted">
            Un compte est nécessaire pour activer un code : c&apos;est lui qui garde la durée de ton
            accès. Plusieurs codes s&apos;additionnent, et rien ne se renouvelle automatiquement.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Ce que ce site ne promet pas</h2>
        <p className="muted small">
          Aucun gain, aucune certitude. Les probabilités affichées sont comparées au marché à chaque
          calcul, et le marché reste le meilleur estimateur mesuré sur les courses déjà courues.
          L&apos;accès donne des données et des outils, pas des résultats.
        </p>
        <p className="muted small">
          Ce site ne prend ni ne place aucun pari. La consultation de pronostics reste un loisir :
          jouer comporte des risques, endettement, isolement, dépendance.
        </p>
      </div>
    </div>
  );
}
