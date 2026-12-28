from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Sequence

from psycopg import Connection

MODELE = "v1-forme-driver-rk"
FENETRE = 5
LISSAGE = 5.0
PRIOR_VICTOIRE = 0.10
MIN_COURSES_CALIBRATION = 300
PART_AJUSTEMENT = 0.7
MIN_ECHANTILLONS_AJUSTEMENT = 50

POIDS = {
    "forme": 1.0,
    "victoires": 0.8,
    "reduction": 1.2,
    "driver": 0.6,
    "entraineur": 0.5,
    "gains": 0.5,
    "deferrage": 0.2,
}

POIDS_RECENCE = (1.0, 0.8, 0.6, 0.4, 0.2)

PARTANT_SQL = """
select c.id as course_id,
       c.date_course,
       c.arrivee_definitive,
       p.num_pmu,
       p.cheval_id,
       p.nom,
       p.driver,
       p.entraineur,
       p.deferre,
       p.statut,
       p.place,
       p.cote_direct::float8 as cote_direct,
       p.reduction_km_ms,
       p.gains_carriere_centimes
from courses c
join partants p on p.course_id = c.id
where (%(since)s::date is null or c.date_course >= %(since)s::date)
order by c.date_course, c.num_reunion, c.num_course, p.num_pmu
"""

DELETE_SQL = "delete from pronostics where course_id = any(%(ids)s)"

EVALUATION_SQL = """
insert into evaluations_modele (modele, courses, partants, courses_ajustement,
                                courses_evaluation, temperature, calibre,
                                log_loss_modele, log_loss_marche, log_loss_uniforme)
values (%(modele)s, %(courses)s, %(partants)s, %(courses_ajustement)s,
        %(courses_evaluation)s, %(temperature)s, %(calibre)s,
        %(log_loss_modele)s, %(log_loss_marche)s, %(log_loss_uniforme)s)
"""

PURGE_SQL = """
delete from evaluations_modele
where modele = %(modele)s
  and id < (
      select min(id) from (
          select id from evaluations_modele
          where modele = %(modele)s
          order by id desc
          limit %(limite)s
      ) as garde
  )
"""

INSERT_SQL = """
insert into pronostics (course_id, num_pmu, score, probabilite, cote, proba_marche,
                        valeur, modele, calibre)
values (%(course_id)s, %(num_pmu)s, %(score)s, %(probabilite)s, %(cote)s,
        %(proba_marche)s, %(valeur)s, %(modele)s, %(calibre)s)
on conflict (course_id, num_pmu) do update
set score = excluded.score,
    probabilite = excluded.probabilite,
    cote = excluded.cote,
    proba_marche = excluded.proba_marche,
    valeur = excluded.valeur,
    modele = excluded.modele,
    calibre = excluded.calibre,
    calcule_at = now()
"""


@dataclass
class Entite:
    starts: int = 0
    wins: int = 0
    places: int = 0
    performances: deque = field(default_factory=lambda: deque(maxlen=FENETRE))
    reductions: deque = field(default_factory=lambda: deque(maxlen=FENETRE))
    gains: int = 0

    def taux_victoire(self) -> float:
        return (self.wins + LISSAGE * PRIOR_VICTOIRE) / (self.starts + LISSAGE)

    def forme(self) -> float | None:
        if not self.performances:
            return None
        poids = POIDS_RECENCE[: len(self.performances)]
        return sum(value * weight for value, weight in zip(self.performances, poids)) / sum(poids)

    def reduction(self) -> float | None:
        if not self.reductions:
            return None
        return sum(self.reductions) / len(self.reductions)

    def gains_par_course(self) -> float:
        if self.starts == 0:
            return 0.0
        return self.gains / self.starts


@dataclass
class Partant:
    num_pmu: int
    nom: str
    cheval_id: str | None
    driver: str | None
    entraineur: str | None
    deferre: str | None
    statut: str | None
    place: int | None
    cote: float | None
    reduction_km_ms: int | None
    gains: int | None
    features: dict[str, float | None] = field(default_factory=dict)
    score: float = 0.0


@dataclass
class Course:
    course_id: int
    date_course: date
    arrivee_definitive: bool
    partants: list[Partant] = field(default_factory=list)


@dataclass
class Rapport:
    courses: int = 0
    partants: int = 0
    courses_avec_resultat: int = 0
    temperature: float = 1.0
    calibre: bool = False
    log_loss_modele: float | None = None
    log_loss_marche: float | None = None
    log_loss_uniforme: float | None = None
    courses_marche: int = 0
    echantillons_ajustement: int = 0


def _nombre_partants(partants: Sequence[Partant]) -> int:
    return sum(1 for partant in partants if partant.statut == "PARTANT")


def _performance(place: int | None, nb_partants: int) -> float:
    if place is None or nb_partants < 2:
        return 0.0
    return max(0.0, 1.0 - (place - 1) / (nb_partants - 1))


def _z_scores(values: Sequence[float | None]) -> list[float]:
    presents = [value for value in values if value is not None]
    if len(presents) < 2:
        return [0.0] * len(values)
    moyenne = sum(presents) / len(presents)
    variance = sum((value - moyenne) ** 2 for value in presents) / len(presents)
    ecart = math.sqrt(variance)
    if ecart <= 0:
        return [0.0] * len(values)
    return [0.0 if value is None else (value - moyenne) / ecart for value in values]


def _features(
    partant: Partant,
    chevaux: dict[str, Entite],
    drivers: dict[str, Entite],
    entraineurs: dict[str, Entite],
) -> dict[str, float | None]:
    cheval = chevaux.get(partant.cheval_id) if partant.cheval_id else None
    driver = drivers.get(partant.driver) if partant.driver else None
    entraineur = entraineurs.get(partant.entraineur) if partant.entraineur else None
    return {
        "forme": cheval.forme() if cheval else None,
        "victoires": cheval.taux_victoire() if cheval else None,
        "reduction": cheval.reduction() if cheval else None,
        "driver": driver.taux_victoire() if driver else None,
        "entraineur": entraineur.taux_victoire() if entraineur else None,
        "gains": cheval.gains_par_course() if cheval else None,
        "deferrage": 1.0 if (partant.deferre or "").startswith("DEFERRE") else 0.0,
    }


def _scores(partants: Sequence[Partant]) -> None:
    colonnes = {nom: [partant.features.get(nom) for partant in partants] for nom in POIDS}
    z = {nom: _z_scores(valeurs) for nom, valeurs in colonnes.items()}
    for index, partant in enumerate(partants):
        score = 0.0
        for nom, poids in POIDS.items():
            valeur = z[nom][index]
            if nom == "reduction":
                valeur = -valeur
            score += poids * valeur
        partant.score = score


def _softmax(scores: Sequence[float], temperature: float) -> list[float]:
    if not scores:
        return []
    maximum = max(scores)
    exps = [math.exp((score - maximum) / temperature) for score in scores]
    total = sum(exps)
    if total <= 0:
        return [1.0 / len(scores)] * len(scores)
    return [value / total for value in exps]


def _log_likelihood(scores: Sequence[float], winner: int, temperature: float) -> float:
    probabilites = _softmax(scores, temperature)
    if winner < 0 or winner >= len(probabilites):
        return 0.0
    return math.log(max(probabilites[winner], 1e-12))


def fit_temperature(echantillons: Sequence[tuple[list[float], int]]) -> float:
    if not echantillons:
        return 1.0
    meilleure = 1.0
    meilleur_score = sum(_log_likelihood(scores, winner, 1.0) for scores, winner in echantillons)
    temperature = 0.05
    while temperature <= 200.0:
        total = sum(_log_likelihood(scores, winner, temperature) for scores, winner in echantillons)
        if total > meilleur_score:
            meilleure, meilleur_score = temperature, total
        temperature *= 1.12
    return round(meilleure, 4)


def _probas_marche(partants: Sequence[Partant]) -> dict[int, float]:
    inverses = {
        partant.num_pmu: 1.0 / partant.cote
        for partant in partants
        if partant.cote is not None and partant.cote > 1.0
    }
    total = sum(inverses.values())
    if total <= 0:
        return {}
    return {num: valeur / total for num, valeur in inverses.items()}


def _charger(conn: Connection, since: date | None) -> list[Course]:
    rows = conn.execute(PARTANT_SQL, {"since": since}).fetchall()
    courses: list[Course] = []
    courante: Course | None = None
    for row in rows:
        course_id = row[0]
        if courante is None or courante.course_id != course_id:
            courante = Course(course_id=course_id, date_course=row[1], arrivee_definitive=row[2])
            courses.append(courante)
        courante.partants.append(
            Partant(
                num_pmu=row[3],
                nom=row[5],
                cheval_id=row[4],
                driver=row[6],
                entraineur=row[7],
                deferre=row[8],
                statut=row[9],
                place=row[10],
                cote=row[11],
                reduction_km_ms=row[12],
                gains=row[13],
            )
        )
    return courses


def _mettre_a_jour(
    course: Course,
    chevaux: dict[str, Entite],
    drivers: dict[str, Entite],
    entraineurs: dict[str, Entite],
) -> None:
    nb = _nombre_partants(course.partants)
    for partant in course.partants:
        if partant.statut != "PARTANT" or partant.place is None:
            continue
        performance = _performance(partant.place, nb)
        reduction = partant.reduction_km_ms
        for registre, cle in (
            (chevaux, partant.cheval_id),
            (drivers, partant.driver),
            (entraineurs, partant.entraineur),
        ):
            if not cle:
                continue
            entite = registre.setdefault(cle, Entite())
            entite.starts += 1
            if partant.place == 1:
                entite.wins += 1
            if partant.place <= 3:
                entite.places += 1
            entite.performances.appendleft(performance)
            if reduction:
                entite.reductions.appendleft(float(reduction))
        if partant.cheval_id:
            entite = chevaux.setdefault(partant.cheval_id, Entite())
            entite.gains += partant.gains or 0


def compute(conn: Connection, since: date | None = None) -> Rapport:
    rapport = Rapport()
    courses = _charger(conn, since)
    chevaux: dict[str, Entite] = {}
    drivers: dict[str, Entite] = {}
    entraineurs: dict[str, Entite] = {}

    analyses: list[Course] = []
    echantillons: list[tuple[list[float], int]] = []
    ids_echantillons: list[int] = []

    for course in courses:
        course.partants = [p for p in course.partants if p.statut == "PARTANT"]
        if not course.partants:
            continue
        for partant in course.partants:
            partant.features = _features(partant, chevaux, drivers, entraineurs)
        if len(course.partants) >= 2:
            _scores(course.partants)
            gagnant = next((p for p in course.partants if p.place == 1), None)
            if course.arrivee_definitive and gagnant is not None:
                index = next(
                    (i for i, p in enumerate(course.partants) if p.num_pmu == gagnant.num_pmu), -1
                )
                if index >= 0:
                    echantillons.append(([p.score for p in course.partants], index))
                    ids_echantillons.append(course.course_id)
                rapport.courses_avec_resultat += 1
            analyses.append(course)
        _mettre_a_jour(course, chevaux, drivers, entraineurs)

    rapport.courses = len(analyses)
    rapport.partants = sum(len(course.partants) for course in analyses)

    if len(echantillons) >= MIN_ECHANTILLONS_AJUSTEMENT:
        part = int(len(echantillons) * PART_AJUSTEMENT)
        ajustement = echantillons[:part]
        ids_evaluation = set(ids_echantillons[part:])
    else:
        ajustement = []
        ids_evaluation = set(ids_echantillons)

    rapport.echantillons_ajustement = len(ajustement)
    rapport.calibre = len(ajustement) >= MIN_COURSES_CALIBRATION
    rapport.temperature = fit_temperature(ajustement) if ajustement else 1.0

    lignes: list[dict[str, Any]] = []
    pertes_modele = 0.0
    pertes_marche = 0.0
    pertes_uniforme = 0.0
    comptes = 0

    for course in analyses:
        probabilites = _softmax([p.score for p in course.partants], rapport.temperature)
        marche = _probas_marche(course.partants)
        gagnant = next((p for p in course.partants if p.place == 1), None)
        if (
            course.course_id in ids_evaluation
            and course.arrivee_definitive
            and gagnant is not None
            and marche
        ):
            index = next(i for i, p in enumerate(course.partants) if p.num_pmu == gagnant.num_pmu)
            q = marche.get(gagnant.num_pmu)
            if q is not None:
                pertes_modele -= math.log(max(probabilites[index], 1e-12))
                pertes_marche -= math.log(max(q, 1e-12))
                pertes_uniforme += math.log(len(course.partants))
                comptes += 1
                rapport.courses_marche += 1
        for partant, probabilite in zip(course.partants, probabilites):
            proba_marche = marche.get(partant.num_pmu)
            lignes.append(
                {
                    "course_id": course.course_id,
                    "num_pmu": partant.num_pmu,
                    "score": round(partant.score, 6),
                    "probabilite": round(probabilite, 6),
                    "cote": partant.cote,
                    "proba_marche": None if proba_marche is None else round(proba_marche, 6),
                    "valeur": (
                        None if proba_marche is None else round(probabilite - proba_marche, 6)
                    ),
                    "modele": MODELE,
                    "calibre": rapport.calibre,
                }
            )

    if comptes:
        rapport.log_loss_modele = round(pertes_modele / comptes, 4)
        rapport.log_loss_marche = round(pertes_marche / comptes, 4)
        rapport.log_loss_uniforme = round(pertes_uniforme / comptes, 4)

    conn.execute(
        EVALUATION_SQL,
        {
            "modele": MODELE,
            "courses": rapport.courses,
            "partants": rapport.partants,
            "courses_ajustement": rapport.echantillons_ajustement,
            "courses_evaluation": rapport.courses_marche,
            "temperature": rapport.temperature,
            "calibre": rapport.calibre,
            "log_loss_modele": rapport.log_loss_modele,
            "log_loss_marche": rapport.log_loss_marche,
            "log_loss_uniforme": rapport.log_loss_uniforme,
        },
    )
    conn.execute(PURGE_SQL, {"modele": MODELE, "limite": 100})

    ids = [course.course_id for course in analyses]
    if ids:
        conn.execute(DELETE_SQL, {"ids": ids})
    if lignes:
        with conn.cursor() as cur:
            cur.executemany(INSERT_SQL, lignes)
    conn.commit()
    return rapport
