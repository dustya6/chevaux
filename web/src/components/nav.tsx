"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LIENS = [
  { href: "/", label: "Accueil" },
  { href: "/courses", label: "Courses" },
  { href: "/chevaux", label: "Chevaux" },
  { href: "/comparer", label: "Comparer" },
  { href: "/statistiques", label: "Statistiques" },
  { href: "/professionnels", label: "Professionnels" },
  { href: "/premium", label: "Premium" },
];

export function Nav() {
  const chemin = usePathname() ?? "/";
  return (
    <nav className="nav">
      {LIENS.map((lien) => {
        const actif = lien.href === "/" ? chemin === "/" : chemin.startsWith(lien.href);
        return (
          <Link key={lien.href} href={lien.href} className={actif ? "actif" : undefined}>
            {lien.label}
          </Link>
        );
      })}
      <Link href="/recherche" className="nav-recherche">
        Recherche
      </Link>
      <Link href="/compte" className="nav-recherche">
        Compte
      </Link>
    </nav>
  );
}
