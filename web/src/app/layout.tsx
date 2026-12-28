import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Site en préparation",
    template: "%s · Chevaux",
  },
  description: "Plateforme d'analyse des courses hippiques, en cours de construction.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <header className="site-header">
          <div className="shell inner">
            <Link href="/" className="brand">
              <span className="mark">◆</span>
              <span>Chevaux</span>
              <span className="tag">en préparation</span>
            </Link>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="shell inner">
            <span>Ce site ne prend ni ne place aucun pari.</span>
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
