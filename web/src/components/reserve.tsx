import Link from "next/link";

import { PRIX } from "@/lib/premium";

export function VerrouPremium({
  titre,
  description,
  points,
}: {
  titre: string;
  description: string;
  points: string[];
}) {
  return (
    <div className="card dossier-verrou">
      <div className="section-head" style={{ justifyContent: "space-between" }}>
        <h2>{titre}</h2>
        <span className="badge gold">Premium</span>
      </div>
      <p className="muted small">{description}</p>
      <ul className="liste-simple">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <div className="actions-ligne">
        <Link href="/premium" className="button">
          Voir la formule · {PRIX.mensuel.toFixed(2).replace(".", ",")} € / mois
        </Link>
        <Link href="/connexion" className="button ghost">
          J&apos;ai déjà un compte
        </Link>
        <Link href="/courses" className="button ghost">
          Voir les courses du jour
        </Link>
      </div>
    </div>
  );
}

export function VerrouPage({
  eyebrow,
  titre,
  description,
  points,
}: {
  eyebrow: string;
  titre: string;
  description: string;
  points: string[];
}) {
  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{titre}</h1>
          <p className="muted small">{description}</p>
        </div>
      </div>
      <div className="card dossier-verrou">
        <div className="section-head" style={{ justifyContent: "space-between" }}>
          <h2>Réservé aux abonnés</h2>
          <span className="badge gold">Premium</span>
        </div>
        <ul className="liste-simple">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <div className="actions-ligne">
          <Link href="/premium" className="button">
            Voir la formule · {PRIX.mensuel.toFixed(2).replace(".", ",")} € / mois
          </Link>
          <Link href="/connexion" className="button ghost">
            J&apos;ai déjà un compte
          </Link>
          <Link href="/courses" className="button ghost">
            Voir les courses du jour
          </Link>
        </div>
        <p className="small muted" style={{ marginTop: 12 }}>
          Le programme, les partants, les cotes et les arrivées restent consultables gratuitement.
        </p>
      </div>
    </div>
  );
}
