export function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00Z`);
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatTime(value: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatMoment(value: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function ageMinutes(value: string | Date | null, maintenant = new Date()): number | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Math.max(0, Math.round((maintenant.getTime() - date.getTime()) / 60000));
}

export function formatAge(minutes: number | null): string {
  if (minutes === null) return "—";
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  if (heures < 24) {
    return reste === 0 ? `il y a ${heures} h` : `il y a ${heures} h ${reste} min`;
  }
  const jours = Math.floor(heures / 24);
  return `il y a ${jours} j`;
}

export function formatDistance(meters: number | null): string {
  if (meters === null) return "—";
  return `${new Intl.NumberFormat("fr-FR").format(meters)} m`;
}

export function formatEuros(value: number | null, fractionDigits = 0): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatReduction(msPerKm: number | null): string {
  if (msPerKm === null || msPerKm <= 0) return "—";
  const totalTenths = Math.round(msPerKm / 100);
  const minutes = Math.floor(totalTenths / 600);
  const remainder = totalTenths - minutes * 600;
  const seconds = Math.floor(remainder / 10);
  const tenths = remainder - seconds * 10;
  return `${minutes}'${String(seconds).padStart(2, "0")}"${tenths}`;
}

export function formatOdds(value: number | null): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value)}`;
}

export function formatSpecialite(value: string | null): string {
  if (!value) return "—";
  return value
    .replace("TROT_ATTELE", "Trot attelé")
    .replace("TROT_MONTE", "Trot monté")
    .replace("PLAT", "Plat")
    .replace("OBSTACLE", "Obstacle")
    .replace("HAIE", "Haies")
    .replace("STEEPLECHASE", "Steeple")
    .replace("CROSS", "Cross");
}

export function formatDeferre(value: string | null): string {
  if (!value) return "—";
  return value
    .replace("DEFERRE_ANTERIEURS_POSTERIEURS", "Déferré ant. + post.")
    .replace("DEFERRE_ANTERIEURS", "Déferré antérieurs")
    .replace("DEFERRE_POSTERIEURS", "Déferré postérieurs")
    .replace("PROTEGE_ANTERIEURS_DEFERRRE_POSTERIEURS", "Protégé ant. / déferré post.")
    .replace("PROTEGE_ANTERIEURS_POSTERIEURS", "Protégé ant. + post.")
    .replace("PROTEGE_ANTERIEURS", "Protégé antérieurs")
    .replace("PROTEGE_POSTERIEURS", "Protégé postérieurs");
}

export function formatMeteo(
  temperature: number | null,
  vent: number | null,
  direction: string | null,
  nebulosite: string | null,
): string {
  const parts: string[] = [];
  if (temperature !== null) parts.push(`${temperature} °C`);
  if (nebulosite) parts.push(nebulosite.toLowerCase());
  if (vent !== null) {
    parts.push(`${vent} km/h${direction ? ` ${direction}` : ""}`);
  }
  return parts.length > 0 ? parts.join(" · ") : "Météo non communiquée";
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count > 1 ? plural : singular;
}

export function formatHumidite(value: string | null): string {
  if (!value) return "—";
  return (
    {
      sec: "Sol sec",
      humide: "Sol humide",
      tres_humide: "Très humide",
      detrempe: "Détrempé",
    }[value] ?? value
  );
}

export function formatTranche(value: string): string {
  return (
    {
      froid: "Froid (≤ 8 °C)",
      doux: "Doux (8 à 18 °C)",
      chaud: "Chaud (> 18 °C)",
    }[value] ?? value
  );
}

export function formatMm(value: number | null): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value)} mm`;
}

export function formatCelsius(value: number | null): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(value)} °C`;
}

export function formatProbability(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("fr-FR", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}


export function formatDecimal(value: number | null, digits = 2): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function phraseEvaluation(
  courses: number,
  modele: number | null,
  marche: number | null,
  uniforme: number | null,
): string | null {
  if (modele === null || marche === null || uniforme === null || courses <= 0) return null;
  const entete =
    `Sur les ${courses} dernières courses, le modèle obtient ${formatDecimal(modele)} de log loss, ` +
    `le marché ${formatDecimal(marche)} et « même chance pour tous » ${formatDecimal(uniforme)}. `;
  if (modele < uniforme) {
    return (
      entete +
      "Le modèle bat le hasard mais reste derrière le marché : les écarts affichés sont " +
      "indicatifs, pas des conseils de jeu."
    );
  }
  return (
    entete +
    "Le modèle ne bat pas le hasard sur cette période : ses probabilités n'apportent aucun " +
    "signal, ne les utilisez pas pour décider."
  );
}

export function formatStatutCourse(value: string | null): string {
  if (!value) return "—";
  const connus: Record<string, string> = {
    PROGRAMMEE: "À venir",
    DEPART_IMMINENT: "Départ imminent",
    ROUGE_AUX_PARTANTS: "Chevaux en piste",
    ARRIVEE_DEFINITIVE: "Arrivée",
    ARRIVEE_DEFINITIVE_COMPLETE: "Arrivée",
    FIN_COURSE: "Terminée",
  };
  return connus[value] ?? "En cours";
}
