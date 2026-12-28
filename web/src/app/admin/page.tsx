import Link from "next/link";

export const metadata = {
  title: "Console d'administration · Chevaux",
};

export default function AdminPage() {
  return (
    <div className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Console d&apos;administration</h1>
          <p className="muted small">
            Espace réservé à l&apos;administrateur de la plateforme.
          </p>
        </div>
      </div>

      <div className="card">
        <p>
          Cette console n&apos;est pas encore ouverte. Elle permettra de piloter le collecteur,
          relancer un rattrapage historique, corriger une course et gérer les comptes utilisateurs.
        </p>
        <p className="muted small">
          Les comptes utilisateurs sont créés depuis la console d&apos;administration : aucun code
          d&apos;accès n&apos;est demandé sur le site public. Si vous avez besoin d&apos;un compte,
          contactez l&apos;administrateur.
        </p>
        <p style={{ marginTop: 18 }}>
          <Link href="/" className="button ghost">
            Retour aux courses
          </Link>
        </p>
      </div>
    </div>
  );
}
