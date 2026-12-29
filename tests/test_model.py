from __future__ import annotations

from datetime import date, timedelta

import pytest

from hippo import db, model


def _course(conn, jour: int, num_course: int, definitive: bool = True) -> int:
    conn.execute(
        "insert into hippodromes (code, libelle_court, libelle_long) values ('VINC', 'Vincennes', 'Vincennes') on conflict (code) do nothing"
    )
    conn.execute(
        """
        insert into reunions (date_course, num_officiel, hippodrome_code, pays, nature, audience, statut)
        values (%s, 1, 'VINC', 'FRA', 'CORSEE', 'GRAND_PUBLIC', 'PROGRAMMEE')
        on conflict (date_course, num_officiel) do nothing
        """,
        (date(2024, 1, 1) + timedelta(days=jour),),
    )
    row = conn.execute(
        """
        insert into courses (date_course, num_reunion, num_course, hippodrome_code, libelle,
                             discipline, specialite, distance_m, arrivee_definitive)
        values (%s, 1, %s, 'VINC', 'Prix test', 'TROT', 'TROT_ATTELE', 2700, %s)
        returning id
        """,
        (date(2024, 1, 1) + timedelta(days=jour), num_course, definitive),
    ).fetchone()
    return int(row[0])


def _partant(conn, course_id, num_pmu, nom, place, cote, statut="PARTANT"):
    conn.execute(
        "insert into chevaux (id_cheval, nom) values (%s, %s) on conflict (id_cheval) do nothing",
        (f"CH{num_pmu}", nom),
    )
    conn.execute(
        """
        insert into partants (course_id, num_pmu, cheval_id, nom, driver, entraineur,
                              deferre, statut, place, cote_direct)
        values (%s, %s, %s, %s, %s, %s, 'DEFERRE_PIEDS', %s, %s, %s)
        """,
        (course_id, num_pmu, f"CH{num_pmu}", nom, f"D{num_pmu % 3}", f"E{num_pmu % 2}", statut, place, cote),
    )


def test_softmax_somme_a_un():
    probabilites = model._softmax([3.0, 1.0, -2.0, 0.0], 1.5)
    assert pytest.approx(sum(probabilites), abs=1e-12) == 1.0
    assert probabilites[0] == max(probabilites)


def test_softmax_vide_et_egalite():
    assert model._softmax([], 1.0) == []
    assert model._softmax([0.0, 0.0], 1.0) == [0.5, 0.5]


def test_fit_temperature_sans_echantillon():
    assert model.fit_temperature([]) == 1.0


def test_fit_temperature_reduit_la_temperature_quand_le_modele_discrimine():
    echantillons = [([4.0, 0.0, -1.0], 0) for _ in range(200)]
    assert model.fit_temperature(echantillons) < 1.0


def test_fit_temperature_augmente_la_temperature_quand_le_modele_se_trompe():
    echantillons = [([4.0, 0.0, -1.0], 1) for _ in range(200)]
    assert model.fit_temperature(echantillons) > 1.0


def test_z_scores_neutres_quand_une_seule_valeur():
    assert model._z_scores([None, 5.0, None]) == [0.0, 0.0, 0.0]
    assert model._z_scores([1.0, 1.0, 1.0]) == [0.0, 0.0, 0.0]


def test_z_scores_ignorent_les_valeurs_absentes():
    z = model._z_scores([1.0, None, 3.0])
    assert z[1] == 0.0
    assert z[0] < 0 < z[2]


def test_compute_ne_scrute_que_les_partants(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)
    _partant(conn, course_id, 3, "Gamma", None, 9.0, statut="NON_PARTANT")

    rapport = model.compute(conn)

    assert rapport.courses == 1
    assert rapport.partants == 2
    nums = sorted(
        row[0] for row in conn.execute("select num_pmu from pronostics order by num_pmu").fetchall()
    )
    assert nums == [1, 2]


def test_compute_sans_fuite_temporelle(conn):
    premiere = _course(conn, 0, 1)
    _partant(conn, premiere, 1, "Alpha", 1, 2.0)
    _partant(conn, premiere, 2, "Beta", 2, 3.0)

    seconde = _course(conn, 1, 2)
    _partant(conn, seconde, 1, "Alpha", 2, 2.0)
    _partant(conn, seconde, 2, "Beta", 1, 3.0)

    courses = model._charger(conn, None)
    chevaux: dict[str, model.Entite] = {}
    drivers: dict[str, model.Entite] = {}
    entraineurs: dict[str, model.Entite] = {}

    premieres = [p for p in courses[0].partants if p.statut == "PARTANT"]
    secondes = [p for p in courses[1].partants if p.statut == "PARTANT"]

    features_avant = [model._features(p, chevaux, drivers, entraineurs) for p in premieres]
    assert all(value["forme"] is None for value in features_avant)
    assert all(value["victoires"] is None for value in features_avant)

    model._mettre_a_jour(courses[0], chevaux, drivers, entraineurs)
    features_apres = [model._features(p, chevaux, drivers, entraineurs) for p in secondes]

    assert features_apres[0]["forme"] == pytest.approx(1.0)
    assert features_apres[1]["forme"] == pytest.approx(0.0)
    assert features_apres[0]["victoires"] > features_apres[1]["victoires"]


def test_compute_ecrit_probas_et_valeur(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)
    _partant(conn, course_id, 3, "Gamma", 3, 6.0)

    rapport = model.compute(conn)

    assert rapport.calibre is False
    assert rapport.temperature == 1.0
    lignes = conn.execute(
        "select num_pmu, probabilite, proba_marche, valeur, calibre from pronostics order by num_pmu"
    ).fetchall()
    assert len(lignes) == 3
    assert sum(row[1] for row in lignes) == pytest.approx(1.0, abs=1e-5)
    assert sum(row[2] for row in lignes) == pytest.approx(1.0, abs=1e-5)
    for num_pmu, probabilite, proba_marche, valeur, calibre in lignes:
        assert valeur == pytest.approx(probabilite - proba_marche, abs=1e-5)
        assert calibre is False


def test_compute_est_idempotent(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)

    model.compute(conn)
    premier = conn.execute("select count(*) from pronostics").fetchone()[0]
    model.compute(conn)
    second = conn.execute("select count(*) from pronostics").fetchone()[0]
    assert premier == second == 2


def test_compute_sans_cote_laisse_la_valeur_nulle(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, None)
    _partant(conn, course_id, 2, "Beta", 2, None)

    rapport = model.compute(conn)

    assert rapport.log_loss_modele is None
    lignes = conn.execute("select proba_marche, valeur from pronostics").fetchall()
    assert all(row[0] is None and row[1] is None for row in lignes)


def test_v_pronostics_classe_les_partants(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)
    _partant(conn, course_id, 3, "Gamma", 3, 6.0)
    model.compute(conn)

    lignes = conn.execute(
        "select rang, num_pmu, nom, probabilite from v_pronostics order by rang"
    ).fetchall()
    assert [row[0] for row in lignes] == [1, 2, 3]
    assert all(row[2] is not None for row in lignes)
    assert lignes[0][3] >= lignes[1][3] >= lignes[2][3]


def test_resultat_non_definitif_n_entre_pas_dans_l_evaluation(conn):
    course_id = _course(conn, 0, 1, definitive=False)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)

    rapport = model.compute(conn)

    assert rapport.courses_avec_resultat == 0
    assert rapport.courses_marche == 0
    assert rapport.log_loss_modele is None
    assert rapport.log_loss_marche is None


def test_ajustement_sur_une_partie_et_evaluation_hors_echantillon(conn):
    for jour in range(60):
        course_id = _course(conn, jour, 1)
        for num_pmu, nom in ((1, "Alpha"), (2, "Beta"), (3, "Gamma")):
            cheval = f"C{jour}-{num_pmu}"
            conn.execute("insert into chevaux (id_cheval, nom) values (%s, %s)", (cheval, nom))
            conn.execute(
                """insert into partants (course_id, num_pmu, cheval_id, nom, driver, entraineur,
                                        deferre, statut, place, cote_direct)
                   values (%s, %s, %s, %s, 'D1', 'E1', 'DEFERRE_PIEDS', 'PARTANT', %s, 3.0)""",
                (course_id, num_pmu, cheval, nom, num_pmu),
            )

    rapport = model.compute(conn)

    assert rapport.echantillons_ajustement == 42
    assert rapport.courses_marche == 18
    assert rapport.log_loss_uniforme == pytest.approx(1.0986, abs=1e-3)
    assert rapport.log_loss_modele == rapport.log_loss_uniforme


def test_scores_identiques_donnent_une_probabilite_uniforme(conn):
    course_id = _course(conn, 0, 1)
    for num_pmu, nom in ((1, "Alpha"), (2, "Beta"), (3, "Gamma"), (4, "Delta")):
        _partant(conn, course_id, num_pmu, nom, num_pmu, 4.0)

    model.compute(conn)

    probabilites = [
        row[0]
        for row in conn.execute("select probabilite from pronostics order by num_pmu").fetchall()
    ]
    assert probabilites == [0.25, 0.25, 0.25, 0.25]


def test_fit_temperature_garde_un_quand_aucune_discrimination():
    echantillons = [([0.0, 0.0, 0.0], 1) for _ in range(80)]
    assert model.fit_temperature(echantillons) == 1.0


def test_evaluation_est_persistee(conn):
    for jour in range(12):
        course_id = _course(conn, jour, 1)
        for num_pmu, nom in ((1, "Alpha"), (2, "Beta"), (3, "Gamma")):
            cheval = f"P{jour}-{num_pmu}"
            conn.execute("insert into chevaux (id_cheval, nom) values (%s, %s)", (cheval, nom))
            conn.execute(
                """insert into partants (course_id, num_pmu, cheval_id, nom, driver, entraineur,
                                        deferre, statut, place, cote_direct)
                   values (%s, %s, %s, %s, 'D1', 'E1', 'DEFERRE_PIEDS', 'PARTANT', %s, 3.0)""",
                (course_id, num_pmu, cheval, nom, num_pmu),
            )

    rapport = model.compute(conn)

    lignes = conn.execute(
        """select modele, courses, courses_ajustement, courses_evaluation, calibre,
                  log_loss_modele, log_loss_marche, log_loss_uniforme
           from v_evaluations_modele order by id desc"""
    ).fetchall()
    assert len(lignes) == 1
    modele, courses, ajustement, evaluation, calibre, ll_modele, ll_marche, ll_uniforme = lignes[0]
    assert modele == model.MODELE
    assert courses == rapport.courses == 12
    assert ajustement == 0
    assert evaluation == 12
    assert calibre is False
    assert ll_modele == ll_uniforme == pytest.approx(1.0986, abs=1e-3)
    assert ll_marche is not None


def test_evaluations_anciennes_sont_purgees(conn):
    course_id = _course(conn, 0, 1)
    _partant(conn, course_id, 1, "Alpha", 1, 2.0)
    _partant(conn, course_id, 2, "Beta", 2, 4.0)

    for _ in range(103):
        model.compute(conn)

    total = conn.execute("select count(*) from evaluations_modele").fetchone()[0]
    assert total == 100
