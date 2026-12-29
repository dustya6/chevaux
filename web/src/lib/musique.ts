export type ResumeMusique = {
  courses: number;
  victoires: number;
  podiums: number;
  fautes: number;
  non_places: number;
};

const TOKEN = /([0-9]|D)([amhscp])/g;

export function lireMusique(musique: string | null, limite = 5): ResumeMusique | null {
  if (!musique) return null;
  const nettoyee = musique.replace(/\(\d+\)/g, "");
  const items = Array.from(nettoyee.matchAll(TOKEN)).slice(0, limite);
  if (items.length === 0) return null;
  const resume: ResumeMusique = {
    courses: items.length,
    victoires: 0,
    podiums: 0,
    fautes: 0,
    non_places: 0,
  };
  for (const item of items) {
    const valeur = item[1];
    if (valeur === "D") {
      resume.fautes += 1;
      continue;
    }
    const place = Number.parseInt(valeur, 10);
    if (place === 0) {
      resume.non_places += 1;
      continue;
    }
    if (place === 1) resume.victoires += 1;
    if (place <= 3) resume.podiums += 1;
  }
  return resume;
}

function pluriel(nombre: number, singulier: string, plurielMot: string): string {
  return `${nombre} ${nombre > 1 ? plurielMot : singulier}`;
}

export function resumerMusique(musique: string | null, limite = 5): string | null {
  const resume = lireMusique(musique, limite);
  if (resume === null) return null;
  const morceaux: string[] = [];
  if (resume.victoires > 0) {
    morceaux.push(pluriel(resume.victoires, "victoire", "victoires"));
  }
  if (resume.podiums > resume.victoires) {
    morceaux.push(pluriel(resume.podiums, "podium", "podiums"));
  }
  if (resume.fautes > 0) {
    morceaux.push(pluriel(resume.fautes, "faute", "fautes"));
  }
  if (morceaux.length === 0) {
    return `${resume.courses} courses, jamais dans les trois`;
  }
  return `${resume.courses} courses : ${morceaux.join(", ")}`;
}
