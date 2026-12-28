from __future__ import annotations

from datetime import date

import pytest

from hippo.normalize import (
    cheval_row,
    country_code,
    course_row,
    datetime_from_ms,
    format_pmu_date,
    hippodrome_row,
    is_trot,
    partant_row,
    performance_rows,
    places_from_arrivee,
    reunion_row,
)


def test_format_pmu_date() -> None:
    assert format_pmu_date(date(2026, 6, 2)) == "02062026"
    assert format_pmu_date(date(2026, 12, 28)) == "28122026"


def test_datetime_from_ms() -> None:
    assert datetime_from_ms(None) is None
    assert datetime_from_ms("abc") is None
    moment = datetime_from_ms(1798412400000)
    assert moment is not None
    assert moment.tzinfo is not None
    assert moment.utcoffset().total_seconds() == 0


def test_country_code_handles_dict_string_and_none() -> None:
    assert country_code({"code": "fra", "libelle": "FRANCE"}) == "FRA"
    assert country_code("FRA") == "FRA"
    assert country_code("") is None
    assert country_code(None) is None
    assert country_code({"libelle": "FRANCE"}) is None


def test_is_trot() -> None:
    assert is_trot("TROT_ATTELE")
    assert is_trot("TROT_MONTE")
    assert not is_trot("PLAT")
    assert not is_trot("OBSTACLE")
    assert not is_trot(None)


def test_places_from_arrivee_simple() -> None:
    assert places_from_arrivee([[6], [7], [10]]) == {6: 1, 7: 2, 10: 3}


def test_places_from_arrivee_dead_heat() -> None:
    assert places_from_arrivee([[1], [2, 3], [4]]) == {1: 1, 2: 2, 3: 2, 4: 3}


def test_places_from_arrivee_tolerates_flat_numbers() -> None:
    assert places_from_arrivee([1, 2, 3]) == {1: 1, 2: 2, 3: 3}
    assert places_from_arrivee(None) == {}


def test_hippodrome_row(programme_payload) -> None:
    row = hippodrome_row(programme_payload["reunions"][0])
    assert row is not None
    assert row["code"]
    assert row["libelle_court"]


def test_reunion_row_is_french(programme_payload) -> None:
    row = reunion_row(date(2026, 6, 2), programme_payload["reunions"][0])
    assert row is not None
    assert row["pays"] == "FRA"
    assert row["num_officiel"] >= 1


def test_reunion_row_captures_meteo(programme_payload) -> None:
    row = reunion_row(date(2026, 6, 2), programme_payload["reunions"][0])
    assert row is not None
    assert row["meteo_temperature_c"] == 19
    assert row["meteo_vent_kmh"] == 31
    assert row["meteo_direction_vent"] == "O"
    assert row["meteo_nebulosite"] == "Très Nuageux"
    assert row["meteo_prevision_at"] is not None


def test_reunion_row_without_meteo() -> None:
    reunion = {"numOfficiel": 1, "hippodrome": {"code": "VIN", "libelleCourt": "VINCENNES"}}
    row = reunion_row(date(2026, 1, 1), reunion)
    assert row is not None
    assert row["meteo_temperature_c"] is None
    assert row["meteo_nebulosite"] is None
    assert row["meteo_prevision_at"] is None


def test_course_row_captures_conditions(programme_payload) -> None:
    reunion = programme_payload["reunions"][0]
    row = course_row(date(2026, 6, 2), reunion, reunion["courses"][0])
    assert row is not None
    assert row["conditions"]
    assert "Monté" in row["conditions"]


def test_course_row(programme_payload) -> None:
    reunion = programme_payload["reunions"][0]
    row = course_row(date(2026, 6, 2), reunion, reunion["courses"][0])
    assert row is not None
    assert row["specialite"].startswith("TROT")
    assert row["distance_m"] > 0
    assert row["allocation_eur"] > 1000
    assert row["heure_depart"] is not None
    assert row["arrivee_definitive"] is True
    assert isinstance(row["ordre_arrivee"], list)


def test_course_row_without_results_has_no_arrivee() -> None:
    reunion = {"numOfficiel": 1, "hippodrome": {"code": "VIN", "libelleCourt": "VINCENNES"}}
    course = {
        "numOrdre": 3,
        "libelle": "PRIX DE TEST",
        "specialite": "TROT_ATTELE",
        "distance": 2700,
        "montantPrix": 40000,
        "heureDepart": 1798453560000,
        "statut": "PROGRAMMEE",
        "ordreArrivee": None,
        "arriveeDefinitive": False,
    }
    row = course_row(date(2026, 12, 29), reunion, course)
    assert row is not None
    assert row["arrivee_definitive"] is False
    assert row["ordre_arrivee"] is None


def test_cheval_row_from_participant(participants_payload) -> None:
    partant = participants_payload["participants"][0]
    row = cheval_row(partant)
    assert row is not None
    assert row["id_cheval"]
    assert row["nom"]
    assert row["nom"] in row["id_cheval"]


def test_partant_row_keeps_decimal_odds(participants_payload) -> None:
    partant = dict(participants_payload["participants"][0])
    partant["dernierRapportDirect"] = {"rapport": 3.6}
    row = partant_row(1, partant, {})
    assert row is not None
    assert row["cote_direct"] == pytest.approx(3.6)


def test_partant_row_keeps_reference_odds(participants_payload) -> None:
    partant = dict(participants_payload["participants"][0])
    partant["dernierRapportDirect"] = {"rapport": 3.6}
    partant["dernierRapportReference"] = {"rapport": 3.3}
    row = partant_row(1, partant, {})
    assert row is not None
    assert row["cote_direct"] == pytest.approx(3.6)
    assert row["cote_reference"] == pytest.approx(3.3)


def test_partant_row_tolerates_missing_reference_odds(participants_payload) -> None:
    partant = dict(participants_payload["participants"][0])
    partant.pop("dernierRapportReference", None)
    row = partant_row(1, partant, {})
    assert row is not None
    assert row["cote_reference"] is None


def test_partant_row_falls_back_on_arrivee(participants_payload) -> None:
    partant = dict(participants_payload["participants"][0])
    partant["numPmu"] = 9
    partant["ordreArrivee"] = None
    partant["nom"] = "CHEVAL SANS ARRIVEE"
    row = partant_row(1, partant, {9: 2})
    assert row is not None
    assert row["place"] == 2


def test_partant_row_rejects_incomplete(participants_payload) -> None:
    assert partant_row(1, {}, {}) is None
    incomplete = dict(participants_payload["participants"][0])
    incomplete.pop("nom", None)
    assert partant_row(1, incomplete, {}) is None


def test_partant_row_keeps_reduction_kilometrique(participants_payload) -> None:
    row = partant_row(1, participants_payload["participants"][0], {})
    assert row is not None
    assert row["reduction_km_ms"] == 87500
    assert row["temps_obtenu_ms"] == 242680


def test_future_partant_has_no_result_fields() -> None:
    partant = {"numPmu": 4, "nom": "CHEVAL A VENIR", "statut": "PARTANT", "ordreArrivee": None}
    row = partant_row(1, partant, {})
    assert row is not None
    assert row["place"] is None
    assert row["reduction_km_ms"] is None
    assert row["cote_direct"] is None


def test_performance_rows_pick_the_right_horse(performances_payload) -> None:
    rows = performance_rows(performances_payload, {"inconnu": "x"})
    assert rows
    expected = {}
    for entry in performances_payload["participants"]:
        course = entry["coursesCourues"][0]
        mine = next(p for p in course["participants"] if p.get("itsHim"))
        expected[entry["nomCheval"]] = mine["place"]["place"]
    assert {row["nom_cheval"]: row["place"] for row in rows} == expected
    for row in rows:
        assert row["date_course"] is not None
    assert any(row["reduction_km_ms"] is not None for row in rows)


def test_disqualified_horse_keeps_its_status(performances_payload) -> None:
    rows = performance_rows(performances_payload)
    disqualifies = [row for row in rows if row["statut_arrivee"] == "DISQUALIFIE"]
    assert disqualifies
    for row in disqualifies:
        assert row["place"] is None
        assert row["reduction_km_ms"] is None


def test_performance_rows_handles_missing_payload() -> None:
    assert performance_rows(None) == []
    assert performance_rows({}) == []
