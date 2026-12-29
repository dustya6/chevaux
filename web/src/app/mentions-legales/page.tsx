import Link from "next/link";

import { ACompleter } from "@/components/a-completer";
import { champsManquants, EDITEUR, HEBERGEUR, SITE, valeur } from "@/lib/identite";

export const metadata = {
  title: "Mentions légales · Chevaux",
};

export default function MentionsLegalesPage() {
  const manquants = [
    ...champsManquants(EDITEUR, "Éditeur : "),
    ...champsManquants(HEBERGEUR, "Hébergeur : ", ["nom", "adresse", "telephone"]),
  ];

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Informations légales</p>
          <h1>Mentions légales</h1>
          <p className="muted small">Dernière mise à jour : {SITE.majLe}</p>
        </div>
      </div>

      <ACompleter champs={manquants} />

      <div className="card">
        <h2>Éditeur du site</h2>
        <p className="muted small">
          Le site {SITE.nom}, accessible à l&apos;adresse {SITE.url}, est édité par :
        </p>
        <ul className="liste-simple">
          <li>
            Nom ou raison sociale :{" "}
            <strong>{valeur(EDITEUR.nom) ?? "à compléter"}</strong>
          </li>
          <li>
            Statut juridique : <strong>{valeur(EDITEUR.statut) ?? "à compléter"}</strong>
          </li>
          <li>
            Adresse : <strong>{valeur(EDITEUR.adresse) ?? "à compléter"}</strong>
          </li>
          <li>
            Immatriculation (SIRET) :{" "}
            <strong>{valeur(EDITEUR.immatriculation) ?? "à compléter"}</strong>
          </li>
          <li>
            Contact :{" "}
            <strong>{valeur(EDITEUR.email) ?? "à compléter"}</strong>
            {valeur(EDITEUR.telephone) ? ` · ${EDITEUR.telephone}` : ""}
          </li>
        </ul>
        <p className="muted small">
          Responsable de la publication : la personne qui édite le site, joignable à l&apos;adresse
          de contact ci-dessus.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Hébergement</h2>
        <p className="muted small">
          Le site et sa base de données sont hébergés sur un serveur dédié exploité pour le compte
          de l&apos;éditeur par :
        </p>
        <ul className="liste-simple">
          <li>
            Nom ou raison sociale :{" "}
            <strong>{valeur(HEBERGEUR.nom) ?? "à compléter"}</strong>
          </li>
          <li>
            Adresse : <strong>{valeur(HEBERGEUR.adresse) ?? "à compléter"}</strong>
          </li>
          <li>
            Téléphone : <strong>{valeur(HEBERGEUR.telephone) ?? "à compléter"}</strong>
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Nature du site</h2>
        <p className="muted small">
          {SITE.nom} est un site d&apos;information et d&apos;analyse des courses hippiques
          françaises. Il publie des données issues du programme officiel des courses, des
          statistiques calculées à partir des résultats passés, et des probabilités estimées par un
          modèle statistique.
        </p>
        <p className="muted small">
          Ce site <strong>ne prend ni ne place aucun pari</strong>, ne détient aucun compte joueur et
          n&apos;est pas un opérateur de jeux d&apos;argent. Il n&apos;existe aucun lien
          d&apos;affiliation, de partenariat commercial ou de rémunération avec le PMU, les sociétés
          de courses ou un opérateur de paris. Les noms et marques cités appartiennent à leurs
          titulaires.
        </p>
        <p className="muted small">
          Aucun gain n&apos;est promis ni garanti. Les probabilités affichées sont des estimations et
          le marché reste, sur les courses déjà courues, le meilleur estimateur mesuré.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Contenus et crédits</h2>
        <p className="muted small">
          Les données de courses (réunions, partants, cotes, arrivées) proviennent de sources
          publiques, notamment le programme officiel. Les photographies d&apos;hippodromes
          proviennent de Wikimedia Commons, sous licence Creative Commons, avec le crédit de leur
          auteur affiché sous l&apos;image.
        </p>
        <p className="muted small">
          La structure du site, ses textes, ses graphiques et ses indicateurs calculés sont la
          propriété de l&apos;éditeur. Toute reproduction intégrale des analyses à des fins
          commerciales est interdite sans autorisation écrite.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Jeu responsable</h2>
        <p className="muted small">
          Les jeux d&apos;argent sont interdits aux mineurs de moins de 18 ans. Jouer comporte des
          risques : endettement, isolement, dépendance. Pour être aidé, un service d&apos;écoute
          anonyme et gratuit est joignable au 09 74 75 13 13, ou sur le site
          joueurs-info-service.fr.
        </p>
        <p className="muted small">
          Voir aussi la <Link href="/confidentialite">politique de confidentialité</Link> et les{" "}
          <Link href="/conditions">conditions d&apos;utilisation</Link>.
        </p>
      </div>
    </div>
  );
}
