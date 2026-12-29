import Link from "next/link";

import { ACompleter } from "@/components/a-completer";
import { champsManquants, EDITEUR, SITE, valeur } from "@/lib/identite";

export const metadata = {
  title: "Politique de confidentialité · Chevaux",
};

export default function ConfidentialitePage() {
  const manquants = champsManquants(EDITEUR, "Responsable de traitement : ");

  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Données personnelles</p>
          <h1>Politique de confidentialité</h1>
          <p className="muted small">Dernière mise à jour : {SITE.majLe}</p>
        </div>
      </div>

      <ACompleter champs={manquants} />

      <div className="card">
        <h2>Qui traite tes données</h2>
        <p className="muted small">
          Le responsable de traitement est l&apos;éditeur du site, joignable à l&apos;adresse{" "}
          <strong>{valeur(EDITEUR.email) ?? "à compléter"}</strong>. Les coordonnées complètes
          figurent dans les <Link href="/mentions-legales">mentions légales</Link>.
        </p>
        <p className="muted small">
          Ce site ne dépose aucun cookie publicitaire, n&apos;utilise aucun outil de statistiques
          d&apos;audience et ne revend aucune donnée.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Ce qui est enregistré, et pourquoi</h2>
        <ul className="liste-simple">
          <li>
            <strong>Ton adresse email</strong> — pour t&apos;identifier, t&apos;envoyer le code de
            connexion et t&apos;écrire au sujet de ton accès. Base légale : l&apos;exécution du
            service que tu demandes.
          </li>
          <li>
            <strong>L&apos;empreinte de ton mot de passe</strong> (algorithme scrypt avec un sel
            aléatoire propre à chaque compte). Le mot de passe lui-même n&apos;est jamais enregistré
            et ne peut pas être lu, y compris par l&apos;éditeur.
          </li>
          <li>
            <strong>La date de ta dernière connexion</strong> et le statut de ton accès (gratuit,
            Premium, date de fin). Base légale : exécution du service.
          </li>
          <li>
            <strong>Les codes de connexion à six chiffres</strong>, conservés vingt minutes sous
            forme d&apos;empreinte, le temps de leur utilisation unique.
          </li>
          <li>
            <strong>Les codes cadeaux activés</strong> : une empreinte du code, sa durée et sa date
            d&apos;utilisation. Aucun code n&apos;est conservé en clair.
          </li>
          <li>
            <strong>L&apos;adresse IP des tentatives de connexion</strong>, immédiatement hachée avec
            un sel secret, et effacée au bout de sept jours. Elle sert uniquement à limiter les
            tentatives répétées et n&apos;est jamais conservée en clair. Base légale : l&apos;intérêt
            légitime à protéger le service contre les attaques.
          </li>
        </ul>
        <p className="muted small">
          Aucune autre donnée personnelle n&apos;est collectée : pas de nom, pas d&apos;adresse
          postale, pas de numéro de téléphone, pas de moyen de paiement (aucun paiement n&apos;est
          possible sur le site).
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Combien de temps</h2>
        <ul className="liste-simple">
          <li>Compte et abonnement : jusqu&apos;à la suppression de ton compte.</li>
          <li>Code de connexion : vingt minutes, puis inutilisable.</li>
          <li>Session ouverte sur un appareil : trente jours.</li>
          <li>Tentatives de connexion (IP hachée) : sept jours.</li>
          <li>Codes cadeaux utilisés : conservés comme preuve de l&apos;accès accordé.</li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Qui peut y accéder</h2>
        <p className="muted small">
          L&apos;éditeur du site, pour la seule maintenance technique. Un prestataire d&apos;envoi
          d&apos;emails (actuellement Brevo) reçoit ton adresse au moment d&apos;envoyer un message :
          il agit comme sous-traitant et n&apos;utilise pas ces adresses pour son compte.
          L&apos;hébergeur stocke les données sans y accéder.
        </p>
        <p className="muted small">
          Aucune donnée n&apos;est vendue, louée ni transmise à des annonceurs ou à des courtiers en
          données.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Le cookie de session</h2>
        <p className="muted small">
          Un seul cookie est déposé : <strong>chevaux_session</strong>. Il contient un identifiant
          technique de session, n&apos;est pas lisible par le JavaScript de la page et sert
          uniquement à te garder connecté pendant trente jours. Il est strictement nécessaire au
          service : il ne demande donc pas de consentement et ne peut pas être désactivé sans
          perdre la connexion. Aucun autre cookie, traceur ou pixel n&apos;est utilisé.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Tes droits</h2>
        <p className="muted small">
          Tu disposes d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de
          limitation, d&apos;opposition et de portabilité sur tes données. Deux d&apos;entre eux
          s&apos;exercent directement dans le site, sans nous écrire :
        </p>
        <ul className="liste-simple">
          <li>
            <strong>Effacer mon compte</strong> : depuis <Link href="/compte">Mon compte</Link>,
            section « Supprimer mon compte ». L&apos;adresse, le mot de passe, l&apos;abonnement, les
            sessions et les codes de connexion sont supprimés immédiatement et définitivement.
          </li>
          <li>
            <strong>Changer mon mot de passe</strong> : depuis{" "}
            <Link href="/mot-de-passe">cette page</Link>.
          </li>
        </ul>
        <p className="muted small">
          Pour les autres demandes, écris à{" "}
          <strong>{valeur(EDITEUR.email) ?? "à compléter"}</strong>. Une réponse est apportée dans un
          délai d&apos;un mois. Si la réponse ne te satisfait pas, tu peux adresser une réclamation à
          la CNIL, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, ou sur cnil.fr.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Sécurité</h2>
        <p className="muted small">
          Le site est servi en HTTPS. Les mots de passe sont stockés en empreinte scrypt, les codes
          de connexion et les codes cadeaux en empreinte SHA-256, les adresses IP des tentatives
          hachées avec un sel secret. Les tentatives de connexion sont limitées en nombre pour
          empêcher la recherche de mot de passe, et chaque code de connexion ne sert qu&apos;une
          fois.
        </p>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Modifications</h2>
        <p className="muted small">
          Cette politique peut évoluer si le site change d&apos;outil ou de prestataire. La date de
          mise à jour figure en haut de la page. Les changements importants seront signalés aux
          comptes concernés.
        </p>
      </div>
    </div>
  );
}
