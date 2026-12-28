import type { Metadata } from "next";
import Link from "next/link";

import { FerACheval } from "@/components/pictos";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chevaux · analyse et pronostic des courses hippiques",
  description:
    "Pronostics des courses du jour : probabilités calculées à partir de la forme, du driver, de la réduction kilométrique et de la météo, comparées aux cotes du marché.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="site-header">
          <div className="shell inner">
            <Link href="/" className="brand">
              <span className="mark">
                <FerACheval taille={20} />
              </span>
              <span>Chevaux</span>
              <span className="tag">analyse hippique</span>
            </Link>
            <nav className="nav">
              <Link href="/">Accueil</Link>
              <Link href="/courses">Courses</Link>
              <Link href="/chevaux">Chevaux</Link>
              <Link href="/statistiques">Statistiques</Link>
              <Link href="/professionnels">Professionnels</Link>
              <Link href="/recherche" className="nav-recherche">
                Recherche
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="shell inner">
            <span>
              Données issues du programme officiel PMU. Ce site ne prend ni ne place aucun pari.
            </span>
            <span>
              <Link href="/admin">Console d&apos;administration</Link>
              <span aria-hidden="true"> · </span>
              <a href="https://appifarm.com" target="_blank" rel="noreferrer">
                ©PME APP
              </a>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
