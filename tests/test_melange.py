from __future__ import annotations

import math

import pytest

from hippo.melange import (
    CourseEvaluee,
    grille,
    log_loss,
    log_loss_moyenne,
    melanger,
    poids_optimal,
    separer,
)


def course(modele, marche, gagnant):
    return CourseEvaluee(modele=tuple(modele), marche=tuple(marche), gagnant=gagnant)


def test_melange_aux_bornes_rend_le_modele_ou_le_marche():
    exemple = course([0.5, 0.3, 0.2], [0.1, 0.6, 0.3], 1)
    assert melanger(exemple, 0.0) == pytest.approx([0.1, 0.6, 0.3])
    assert melanger(exemple, 1.0) == pytest.approx([0.5, 0.3, 0.2])


def test_melange_a_mi_poids_est_la_moyenne_geometrique_normalisee():
    exemple = course([0.64, 0.36], [0.25, 0.75], 0)
    melange = melanger(exemple, 0.5)
    brute = [math.sqrt(0.64 * 0.25), math.sqrt(0.36 * 0.75)]
    attendu = [valeur / sum(brute) for valeur in brute]
    assert melange == pytest.approx(attendu)
    assert sum(melange) == pytest.approx(1.0)


def test_melange_refuse_un_poids_hors_bornes():
    exemple = course([0.5, 0.5], [0.5, 0.5], 0)
    with pytest.raises(ValueError):
        melanger(exemple, -0.1)
    with pytest.raises(ValueError):
        melanger(exemple, 1.1)


def test_log_loss_dune_certitude_parfaite_est_nulle():
    exemple = course([1.0, 0.0], [1.0, 0.0], 0)
    assert log_loss(exemple, melanger(exemple, 0.0)) == pytest.approx(0.0, abs=1e-9)


def test_log_loss_dune_certitude_fausse_est_grande():
    exemple = course([0.0, 1.0], [0.0, 1.0], 0)
    perte = log_loss(exemple, melanger(exemple, 0.0))
    assert perte > 20


def test_la_grille_couvre_zero_a_un():
    assert grille(0.05)[0] == 0.0
    assert grille(0.05)[-1] == pytest.approx(1.0)
    assert len(grille(0.05)) == 21
    assert len(grille(0.5)) == 3


def test_poids_optimal_choisit_le_marche_quand_le_modele_se_trompe():
    courses = [
        course([0.9, 0.1], [0.1, 0.9], 1),
        course([0.8, 0.2], [0.2, 0.8], 1),
        course([0.95, 0.05], [0.05, 0.95], 1),
    ]
    assert poids_optimal(courses) == pytest.approx(0.0)


def test_poids_optimal_choisit_le_modele_quand_il_est_meilleur():
    courses = [
        course([0.1, 0.9], [0.9, 0.1], 1),
        course([0.2, 0.8], [0.8, 0.2], 1),
        course([0.05, 0.95], [0.95, 0.05], 1),
    ]
    assert poids_optimal(courses) == pytest.approx(1.0)


def test_poids_optimal_refuse_une_liste_vide():
    with pytest.raises(ValueError):
        poids_optimal([])


def test_separer_coupe_selon_la_part_demandee():
    courses = [course([0.5, 0.5], [0.5, 0.5], 0) for _ in range(10)]
    ajustement, evaluation = separer(courses, 0.7)
    assert len(ajustement) == 7
    assert len(evaluation) == 3


def test_log_loss_moyenne_sur_liste_vide_est_nulle():
    assert log_loss_moyenne([], 0.5) is None


def test_chargement_ignore_les_courses_sans_gagnant_unique(conn) -> None:
    from hippo import db
    from hippo.cli import _charger_courses_evaluees

    db.init_db(conn)
    course_id = conn.execute(
        """insert into courses (date_course, num_reunion, num_course, libelle,
                                specialite, arrivee_definitive)
           values ('2026-06-01', 1, 1, 'TEST', 'TROT_ATTELE', true) returning id"""
    ).fetchone()[0]
    sans_gagnant = conn.execute(
        """insert into courses (date_course, num_reunion, num_course, libelle,
                                specialite, arrivee_definitive)
           values ('2026-06-01', 1, 2, 'TEST SANS GAGNANT', 'TROT_ATTELE', true) returning id"""
    ).fetchone()[0]
    for course_test, places in ((course_id, (1, 2)), (sans_gagnant, (2, 3))):
        for num_pmu, place in enumerate(places, start=1):
            conn.execute(
                """insert into partants (course_id, num_pmu, nom, statut, place)
                   values (%s, %s, %s, 'PARTANT', %s)""",
                (course_test, num_pmu, f"CHEVAL {num_pmu}", place),
            )
            conn.execute(
                """insert into pronostics (course_id, num_pmu, score, probabilite,
                                           proba_marche, modele)
                   values (%s, %s, 0, 0.5, 0.5, 'test')""",
                (course_test, num_pmu),
            )
    conn.commit()

    courses, ignorees = _charger_courses_evaluees(conn)

    assert len(courses) == 1
    assert ignorees == 1
    assert courses[0].gagnant == 0
    assert courses[0].partants == 2
