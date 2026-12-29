from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Sequence

EPSILON = 1e-12


@dataclass(frozen=True)
class CourseEvaluee:
    modele: tuple[float, ...]
    marche: tuple[float, ...]
    gagnant: int

    @property
    def partants(self) -> int:
        return len(self.modele)


def _normaliser(probabilites: Sequence[float]) -> list[float]:
    bornes = [max(valeur, EPSILON) for valeur in probabilites]
    total = sum(bornes)
    return [valeur / total for valeur in bornes]


def melanger(course: CourseEvaluee, poids_modele: float) -> list[float]:
    if not 0.0 <= poids_modele <= 1.0:
        raise ValueError("le poids du modele doit etre entre 0 et 1")
    if poids_modele == 0.0:
        return _normaliser(course.marche)
    if poids_modele == 1.0:
        return _normaliser(course.modele)
    produits = [
        max(modele, EPSILON) ** poids_modele * max(marche, EPSILON) ** (1.0 - poids_modele)
        for modele, marche in zip(course.modele, course.marche)
    ]
    return _normaliser(produits)


def log_loss(course: CourseEvaluee, probabilites: Sequence[float]) -> float:
    return -math.log(max(probabilites[course.gagnant], EPSILON))


def log_loss_moyenne(courses: Sequence[CourseEvaluee], poids_modele: float) -> float | None:
    if not courses:
        return None
    total = sum(log_loss(course, melanger(course, poids_modele)) for course in courses)
    return total / len(courses)


def grille(pas: float = 0.05) -> list[float]:
    if not 0.0 < pas <= 1.0:
        raise ValueError("le pas doit etre dans ]0, 1]")
    nombre = round(1.0 / pas)
    return [index * pas for index in range(nombre + 1)]


def poids_optimal(courses: Sequence[CourseEvaluee], pas: float = 0.05) -> float:
    if not courses:
        raise ValueError("aucune course a ajuster")
    meilleur_poids = 0.0
    meilleure_perte = log_loss_moyenne(courses, 0.0)
    assert meilleure_perte is not None
    for poids in grille(pas):
        perte = log_loss_moyenne(courses, poids)
        if perte is not None and perte < meilleure_perte:
            meilleur_poids, meilleure_perte = poids, perte
    return meilleur_poids


def separer(
    courses: Sequence[CourseEvaluee], part_ajustement: float = 0.7
) -> tuple[list[CourseEvaluee], list[CourseEvaluee]]:
    if not 0.0 < part_ajustement < 1.0:
        raise ValueError("la part d'ajustement doit etre entre 0 et 1")
    coupe = int(len(courses) * part_ajustement)
    return list(courses[:coupe]), list(courses[coupe:])
