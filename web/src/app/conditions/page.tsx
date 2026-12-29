import Link from "next/link";

import { ACompleter } from "@/components/a-completer";
import { champsManquants, EDITEUR, SITE, valeur } from "@/lib/identite";

export const metadata = {
  title: "Conditions d'utilisation · Chevaux",
};

export default function ConditionsPage() {
  const manquants = champsManquants(EDITEUR, "Éditeur : ");

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Conditions</p>
          <h1>Conditions d&apos;utilisation</h1>
          <p className="muted small">Dernière mise à jour : {SITE.majLe}</p>
        </div>
      </div>

      <ACompleter champs={manquants} />

      <div className="card">
        <h2>Objet</h2>
        <p className="muted small">
          Ces conditions encadrent l&apos;usage du site {SITE.nom} : consultation du programme des
          courses, des statistiques et des analyses, création d&apos;un compte, et ouverture de
          l&apos;accès Premium. Créer un compte vaut acceptation de ces conditions.
        </p>
        <p className="muted small">
          Le site est un service d&apos;information. Il ne prend ni ne place aucun pari et
          n&apos;existe aucun lien commercial avec le PMU ou un opérateur de jeux d&apos;argent.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Ce qui est gratuit, ce qui ne l&apos;est pas</h2>
        <p className="muted small">
          La consultation est gratuite : programme des courses du jour et de demain, partants,
          cotes, arrivées, recherche d&apos;un cheval, catalogue, et le dossier complet de deux
          courses offertes chaque jour.
        </p>
        <p className="muted small">
          L&apos;accès Premium ouvre les pronostics, le dossier de chaque course, le comparateur, les
          statistiques et les fiches professionnelles. Cet accès <strong>ne s&apos;achète pas</strong>
          : aucun paiement n&apos;est possible sur le site, aucune carte bancaire n&apos;est
          demandée, et il n&apos;existe aucune boutique en ligne.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Les codes cadeaux</h2>
        <ul className="liste-simple">
          <li>
            L&apos;accès Premium s&apos;ouvre uniquement avec un <strong>code cadeau</strong> remis par
            l&apos;éditeur ou par un partenaire, d&apos;une durée fixée au moment de sa création (par
            exemple 5 jours, 1 mois ou 1 an).
          </li>
          <li>
            Le code n&apos;est <strong>pas vendu</strong> : il est gratuit et ne peut être ni
            revendu, ni échangé, ni remboursé. Aucun paiement n&apos;étant possible, aucun
            remboursement n&apos;est applicable.
          </li>
          <li>
            Un compte est obligatoire pour l&apos;activer. Un code ne peut être utilisé
            qu&apos;une seule fois, sur un seul compte.
          </li>
          <li>
            Plusieurs codes peuvent être activés successivement sur le même compte : leurs durées
            s&apos;additionnent à partir de la date de fin en cours.
          </li>
          <li>
            L&apos;accès s&apos;arrête automatiquement à la date de fin. Aucun renouvellement, aucun
            prélèvement, aucune reconduction tacite.
          </li>
          <li>
            Un code perdu, détruit ou non conservé par son destinataire ne peut pas être récupéré :
            le site n&apos;enregistre qu&apos;une empreinte, jamais le code lui-même.
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Ton compte</h2>
        <ul className="liste-simple">
          <li>
            Tu fournis une adresse email dont tu es titulaire, vérifiée par un code à six chiffres.
          </li>
          <li>
            Tu choisis un mot de passe d&apos;au moins dix caractères et tu le gardes confidentiel.
            Toute action faite depuis ton compte est réputée venir de toi.
          </li>
          <li>
            Tu peux changer ton mot de passe à tout moment, et supprimer définitivement ton compte
            depuis la page Mon compte.
          </li>
          <li>
            Les accès sont personnels : partager un code cadeau non encore activé avec un tiers est
            possible, mais le compte qui l&apos;active en devient le seul bénéficiaire.
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Aucune garantie de résultat</h2>
        <p className="muted small">
          Les pronostics, probabilités et statistiques sont des estimations calculées sur des
          données passées. Ils ne constituent ni une promesse de gain, ni un conseil en
          investissement, ni une incitation à jouer. Sur l&apos;historique mesuré, le marché reste le
          meilleur estimateur : les analyses comparées aux cotes doivent être lues comme un outil,
          pas comme une certitude.
        </p>
        <p className="muted small">
          Les données peuvent comporter des erreurs, des retards ou des absences : les cotes
          évoluent jusqu&apos;au départ, la météo peut manquer pour certains hippodromes, une arrivée
          peut être modifiée après contrôle. Le site ne peut pas être tenu responsable d&apos;une
          décision prise à partir de ses contenus.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Jeu responsable et âge</h2>
        <p className="muted small">
          L&apos;usage du site est réservé aux personnes majeures. Les jeux d&apos;argent sont
          interdits aux mineurs de moins de 18 ans et comportent des risques : endettement,
          isolement, dépendance. Un service d&apos;écoute anonyme et gratuit existe au 09 74 75 13 13
          et sur joueurs-info-service.fr.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Usage raisonnable</h2>
        <p className="muted small">
          Il est interdit de tenter de contourner l&apos;authentification ou le plafond d&apos;accès,
          d&apos;extraire massivement les données par un robot, ou de perturber le service. Ces
          usages peuvent entraîner la fermeture du compte concerné.
        </p>
        <p className="muted small">
          Le site peut être interrompu pour maintenance, ou cesser d&apos;être proposé. Aucun
          engagement de disponibilité permanente n&apos;est pris, aucun dédommagement n&apos;est dû
          puisque le service est gratuit.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Droit applicable et réclamations</h2>
        <p className="muted small">
          Ces conditions sont soumises au droit français. Une réclamation peut être adressée à{" "}
          <strong>{valeur(EDITEUR.email) ?? "à compléter"}</strong> ; une réponse est apportée dans
          un délai d&apos;un mois. À défaut d&apos;accord, les tribunaux français sont compétents.
        </p>
        <p className="muted small">
          Voir aussi les <Link href="/mentions-legales">mentions légales</Link> et la{" "}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </div>
    </div>
  );
}
