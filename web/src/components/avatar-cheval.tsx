const COULEURS = [
  "#3f6ea8",
  "#7150c8",
  "#2f8f6d",
  "#b25a2a",
  "#9c3959",
  "#2b8391",
  "#8a742c",
  "#5b5fa0",
];

function empreinte(nom: string): number {
  let total = 0;
  for (let index = 0; index < nom.length; index += 1) {
    total = (total * 31 + nom.charCodeAt(index)) % 99991;
  }
  return total;
}

function initiales(nom: string): string {
  const mots = nom.trim().split(/[\s'’-]+/).filter(Boolean);
  if (mots.length === 0) return "?";
  if (mots.length === 1) return mots[0].slice(0, 2);
  return `${mots[0][0]}${mots[mots.length - 1][0]}`;
}

export function AvatarCheval({ nom, taille = 30 }: { nom: string; taille?: number }) {
  const couleur = COULEURS[empreinte(nom) % COULEURS.length];
  return (
    <span
      className="avatar-cheval"
      aria-hidden="true"
      style={{
        width: taille,
        height: taille,
        fontSize: Math.max(10, Math.round(taille * 0.4)),
        background: `linear-gradient(140deg, ${couleur}, ${couleur}99)`,
      }}
    >
      {initiales(nom).toUpperCase()}
    </span>
  );
}
