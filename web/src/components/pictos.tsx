type IconeProps = {
  taille?: number;
  className?: string;
};

export function TeteCheval({ taille = 32, className }: IconeProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      className={className}
      role="presentation"
      focusable="false"
    >
      <path
        d="M7.6 1.0C7.4 2.2 7.2 3.4 7.2 4.4C5.8 6.8 4.4 9.4 3.2 11.2C2.6 12.0 2.0 12.5 1.4 13.0C1.2 13.6 1.4 14.0 2.2 14.2C2.5 14.4 2.9 14.5 3.3 14.5C5.2 16.0 7.6 16.6 9.5 15.2C10.3 14.7 11.0 15.4 11.5 16.6C12.1 18.2 12.3 20.8 12.3 23.0C15.0 24.0 18.0 23.6 20.8 22.9C20.9 19.0 19.9 14.3 18.0 10.5C16.4 7.4 14.0 5.4 11.2 4.7C10.6 4.6 10.0 4.55 9.6 4.5C9.4 3.4 9.0 2.0 7.6 1.0Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function FerACheval({
  taille = 18,
  plein = true,
  className,
}: IconeProps & { plein?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      className={className}
      role="presentation"
      focusable="false"
    >
      <path
        d="M12 2C6.9 2 3.3 5.7 3.3 10.6C3.3 13.9 4.9 16.7 7.4 18.5L8.7 16.5C6.9 15.2 5.8 13.1 5.8 10.6C5.8 6.9 8.5 4.2 12 4.2C15.5 4.2 18.2 6.9 18.2 10.6C18.2 13.1 17.1 15.2 15.3 16.5L16.6 18.5C19.1 16.7 20.7 13.9 20.7 10.6C20.7 5.7 17.1 2 12 2Z"
        fill={plein ? "currentColor" : "none"}
        stroke={plein ? "none" : "currentColor"}
        strokeWidth={plein ? 0 : 1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

const NUAGE_BAS =
  "M7 18.5C4.5 18.5 2.5 16.5 2.5 14C2.5 11.7 4.2 9.8 6.4 9.6C7.2 7 9.5 5.2 12.3 5.2C15.6 5.2 18.3 7.8 18.5 11C20.4 11.4 21.5 13 21.5 15C21.5 17 20 18.5 18 18.5Z";
const NUAGE_HAUT =
  "M7 15.2C4.5 15.2 2.5 13.2 2.5 10.7C2.5 8.4 4.2 6.5 6.4 6.3C7.2 3.7 9.5 1.9 12.3 1.9C15.6 1.9 18.3 4.5 18.5 7.7C20.4 8.1 21.5 9.7 21.5 11.7C21.5 13.7 20 15.2 18 15.2Z";

export type Temps = "soleil" | "nuage" | "pluie" | "neige" | "brouillard";

export function tempsDepuis(nebulosite: string | null, precipitations: number | null): Temps {
  const libelle = (nebulosite ?? "").toLowerCase();
  if (libelle.includes("neige")) return "neige";
  if (libelle.includes("brouillard") || libelle.includes("brume")) return "brouillard";
  if (
    libelle.includes("pluie") ||
    libelle.includes("averse") ||
    libelle.includes("orage") ||
    (precipitations ?? 0) >= 2
  ) {
    return "pluie";
  }
  if (libelle.includes("ensoleill") || libelle.includes("clair") || libelle.includes("beau")) {
    return "soleil";
  }
  return "nuage";
}

export function MeteoIcon({
  nebulosite = null,
  precipitations = null,
  temps: tempsForce = null,
  taille = 22,
  className,
}: IconeProps & {
  nebulosite?: string | null;
  precipitations?: number | null;
  temps?: Temps | null;
}) {
  const temps = tempsForce ?? tempsDepuis(nebulosite, precipitations);
  return (
    <svg
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      className={className}
      role="presentation"
      focusable="false"
    >
      {temps === "soleil" ? (
        <>
          <circle cx="12" cy="12" r="4.3" fill="currentColor" />
          <path
            d="M12 2.2v2.5M12 19.3v2.5M2.2 12h2.5M19.3 12h2.5M5 5l1.8 1.8M17.2 17.2l1.8 1.8M19 5l-1.8 1.8M6.8 17.2L5 19"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : null}
      {temps === "nuage" ? <path d={NUAGE_BAS} fill="currentColor" /> : null}
      {temps === "pluie" ? (
        <>
          <path d={NUAGE_HAUT} fill="currentColor" />
          <path
            d="M8.2 17.6l-1.4 2.8M12 17.6l-1.4 2.8M15.8 17.6l-1.4 2.8"
            stroke="currentColor"
            strokeWidth={1.9}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : null}
      {temps === "neige" ? (
        <>
          <path d={NUAGE_HAUT} fill="currentColor" />
          <circle cx="7.6" cy="18.8" r="1.4" fill="currentColor" />
          <circle cx="12" cy="20.6" r="1.4" fill="currentColor" />
          <circle cx="16.4" cy="18.8" r="1.4" fill="currentColor" />
        </>
      ) : null}
      {temps === "brouillard" ? (
        <>
          <path d={NUAGE_HAUT} fill="currentColor" />
          <path
            d="M4 17.4h16M6 20.4h12"
            stroke="currentColor"
            strokeWidth={1.9}
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : null}
    </svg>
  );
}
