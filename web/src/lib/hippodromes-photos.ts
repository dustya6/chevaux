export type PhotoHippodrome = {
  fichier: string;
  auteur: string;
  licence: string;
  licenceUrl: string | null;
  source: string;
  alt: string;
};

export const PHOTOS_HIPPODROMES: Record<string, PhotoHippodrome> = {
  VIN: {
    fichier: "/photos/trot-attele.webp",
    auteur: "Lars Jakobsson / Kanal 75",
    licence: "CC BY 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by/3.0",
    source: "https://commons.wikimedia.org/wiki/File:Prix_d%27Am%C3%A9rique_2014_001.jpg",
    alt: "Trot attelé sur la piste de l'hippodrome de Paris-Vincennes, tribunes pleines sous la pluie",
  },
  GRA: {
    fichier: "/photos/hippodromes/GRA.webp",
    auteur: "Ikmo-ned",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source:
      "https://commons.wikimedia.org/wiki/File:FranceNormandieGraignesBallTrapJeanClaudeHallais.jpg",
    alt: "Trotteur attelé sur la piste en terre de l'hippodrome de Graignes",
  },
  VIR: {
    fichier: "/photos/hippodromes/VIR.webp",
    auteur: "Ikmo-ned",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source:
      "https://commons.wikimedia.org/wiki/File:FranceNormandieVireHippodromeChristopheGallierFairyWhite.jpg",
    alt: "Trotteur attelé sur la piste en terre de l'hippodrome de Vire",
  },
  ENG: {
    fichier: "/photos/hippodromes/ENG.webp",
    auteur: "Agence Rol (1926)",
    licence: "Domaine public",
    licenceUrl: null,
    source:
      "https://commons.wikimedia.org/wiki/File:Enghien,_26-3-07,_Prix_du_Hainaut,_saut_du_mur_en_terre,_2e_tour_-_btv1b53226514j.jpg",
    alt: "Course à l'hippodrome d'Enghien en 1907, franchissement du mur en terre",
  },
  CHR: {
    fichier: "/photos/hippodromes/CHR.webp",
    auteur: "Fédération des Courses d'Île-de-France",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    source: "https://commons.wikimedia.org/wiki/File:Hippo-chartres1.JPG",
    alt: "Piste de l'hippodrome de Chartres, avec la cathédrale en arrière-plan",
  },
};
