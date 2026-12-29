from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

PMU_DATE_FORMAT = "%d%m%Y"


def format_pmu_date(day: date) -> str:
    return day.strftime(PMU_DATE_FORMAT)


def datetime_from_ms(ms: Any) -> datetime | None:
    if not isinstance(ms, (int, float)):
        return None
    return datetime.fromtimestamp(ms / 1000, tz=timezone.utc)


def country_code(pays: Any) -> str | None:
    if isinstance(pays, dict):
        code = pays.get("code")
        return code.upper() if isinstance(code, str) and code else None
    if isinstance(pays, str) and pays:
        return pays.upper()
    return None


def is_trot(specialite: Any) -> bool:
    return isinstance(specialite, str) and specialite.startswith("TROT")


def _as_int(value: Any) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(round(value))
    if isinstance(value, str):
        try:
            return int(round(float(value.replace(",", "."))))
        except ValueError:
            return None
    return None


def _as_float(value: Any) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.replace(",", "."))
        except ValueError:
            return None
    return None


def _as_text(value: Any) -> str | None:
    if isinstance(value, str):
        stripped = value.strip()
        return stripped or None
    return None


def places_from_arrivee(ordre_arrivee: Any) -> dict[int, int]:
    places: dict[int, int] = {}
    if not isinstance(ordre_arrivee, list):
        return places
    for index, group in enumerate(ordre_arrivee, start=1):
        numbers = group if isinstance(group, list) else [group]
        for number in numbers:
            num = _as_int(number)
            if num is not None:
                places[num] = index
    return places


def hippodrome_row(reunion: dict[str, Any]) -> dict[str, Any] | None:
    hippodrome = reunion.get("hippodrome")
    if not isinstance(hippodrome, dict):
        return None
    code = _as_text(hippodrome.get("code"))
    if code is None:
        return None
    return {
        "code": code,
        "libelle_court": _as_text(hippodrome.get("libelleCourt")) or code,
        "libelle_long": _as_text(hippodrome.get("libelleLong")),
    }


def reunion_row(day: date, reunion: dict[str, Any]) -> dict[str, Any] | None:
    num_officiel = _as_int(reunion.get("numOfficiel"))
    if num_officiel is None:
        return None
    hippodrome = hippodrome_row(reunion)
    specialites = reunion.get("specialites")
    meteo = reunion.get("meteo")
    meteo = meteo if isinstance(meteo, dict) else {}
    return {
        "date_course": day,
        "num_officiel": num_officiel,
        "hippodrome_code": hippodrome["code"] if hippodrome else None,
        "pays": country_code(reunion.get("pays")),
        "nature": _as_text(reunion.get("nature")),
        "audience": _as_text(reunion.get("audience")),
        "statut": _as_text(reunion.get("statut")),
        "specialites": (
            [s for s in specialites if isinstance(s, str)]
            if isinstance(specialites, list)
            else None
        ),
        "meteo_temperature_c": _as_int(meteo.get("temperature")),
        "meteo_vent_kmh": _as_int(meteo.get("forceVent")),
        "meteo_direction_vent": _as_text(meteo.get("directionVent")),
        "meteo_nebulosite_code": _as_text(meteo.get("nebulositeCode")),
        "meteo_nebulosite": _as_text(meteo.get("nebulositeLibelleCourt")),
        "meteo_prevision_at": datetime_from_ms(meteo.get("datePrevision")),
    }


def course_row(day: date, reunion: dict[str, Any], course: dict[str, Any]) -> dict[str, Any] | None:
    num_course = _as_int(course.get("numOrdre"))
    num_reunion = _as_int(reunion.get("numOfficiel"))
    libelle = _as_text(course.get("libelle"))
    if num_course is None or num_reunion is None or libelle is None:
        return None
    hippodrome = hippodrome_row(reunion)
    arrivee_definitive = bool(
        course.get("arriveeDefinitive") or course.get("isArriveeDefinitive")
    )
    return {
        "date_course": day,
        "num_reunion": num_reunion,
        "num_course": num_course,
        "hippodrome_code": hippodrome["code"] if hippodrome else None,
        "libelle": libelle,
        "libelle_court": _as_text(course.get("libelleCourt")),
        "discipline": _as_text(course.get("discipline")),
        "specialite": _as_text(course.get("specialite")),
        "distance_m": _as_int(course.get("distance")),
        "allocation_eur": _as_int(course.get("montantPrix")),
        "heure_depart": datetime_from_ms(course.get("heureDepart")),
        "nb_declares_partants": _as_int(course.get("nombreDeclaresPartants")),
        "statut": _as_text(course.get("statut")),
        "conditions": _as_text(course.get("conditions")),
        "arrivee_definitive": arrivee_definitive,
        "ordre_arrivee": course.get("ordreArrivee") if arrivee_definitive else None,
    }


def cheval_row(partant: dict[str, Any]) -> dict[str, Any] | None:
    nom = _as_text(partant.get("nom"))
    if nom is None:
        return None
    id_cheval = _as_text(partant.get("idCheval"))
    return {
        "id_cheval": id_cheval or nom,
        "nom": nom,
        "pere": _as_text(partant.get("nomPere")),
        "mere": _as_text(partant.get("nomMere")),
        "race": _as_text(partant.get("race")),
        "sexe": _as_text(partant.get("sexe")),
        "robe": _as_text(partant.get("robe")),
    }


def partant_row(
    course_id: int,
    partant: dict[str, Any],
    arrivee_places: dict[int, int] | None = None,
) -> dict[str, Any] | None:
    num_pmu = _as_int(partant.get("numPmu"))
    nom = _as_text(partant.get("nom"))
    if num_pmu is None or nom is None:
        return None
    gains = partant.get("gainsParticipant")
    gains = gains if isinstance(gains, dict) else {}
    rapport = partant.get("dernierRapportDirect")
    rapport = rapport if isinstance(rapport, dict) else {}
    reference = partant.get("dernierRapportReference")
    reference = reference if isinstance(reference, dict) else {}
    place = _as_int(partant.get("ordreArrivee"))
    if place is None and arrivee_places is not None:
        place = arrivee_places.get(num_pmu)
    cheval = cheval_row(partant)
    return {
        "course_id": course_id,
        "num_pmu": num_pmu,
        "cheval_id": cheval["id_cheval"] if cheval else None,
        "nom": nom,
        "age": _as_int(partant.get("age")),
        "sexe": _as_text(partant.get("sexe")),
        "race": _as_text(partant.get("race")),
        "driver": _as_text(partant.get("driver")),
        "entraineur": _as_text(partant.get("entraineur")),
        "eleveur": _as_text(partant.get("eleveur")),
        "proprietaire": _as_text(partant.get("proprietaire")),
        "deferre": _as_text(partant.get("deferre")),
        "oeilleres": _as_text(partant.get("oeilleres")),
        "musique": _as_text(partant.get("musique")),
        "nb_courses": _as_int(partant.get("nombreCourses")),
        "nb_victoires": _as_int(partant.get("nombreVictoires")),
        "nb_places": _as_int(partant.get("nombrePlaces")),
        "nb_places_2": _as_int(partant.get("nombrePlacesSecond")),
        "nb_places_3": _as_int(partant.get("nombrePlacesTroisieme")),
        "gains_carriere_centimes": _as_int(gains.get("gainsCarriere")),
        "gains_victoires_centimes": _as_int(gains.get("gainsVictoires")),
        "gains_place_centimes": _as_int(gains.get("gainsPlace")),
        "gains_annee_centimes": _as_int(gains.get("gainsAnneeEnCours")),
        "gains_annee_precedente_centimes": _as_int(gains.get("gainsAnneePrecedente")),
        "place": place,
        "statut": _as_text(partant.get("statut")),
        "cote_direct": _as_float(rapport.get("rapport")),
        "cote_reference": _as_float(reference.get("rapport")),
        "reduction_km_ms": _as_int(partant.get("reductionKilometrique")),
        "temps_obtenu_ms": _as_int(partant.get("tempsObtenu")),
    }


def performance_rows(
    payload: dict[str, Any] | None,
    cheval_ids: dict[str, str] | None = None,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    if not isinstance(payload, dict):
        return rows
    cheval_ids = cheval_ids or {}
    for entry in payload.get("participants") or []:
        if not isinstance(entry, dict):
            continue
        nom_cheval = _as_text(entry.get("nomCheval")) or _as_text(entry.get("nom"))
        if nom_cheval is None:
            continue
        for course in entry.get("coursesCourues") or []:
            if not isinstance(course, dict):
                continue
            date_ms = course.get("date")
            if not isinstance(date_ms, (int, float)):
                continue
            course_date = datetime.fromtimestamp(date_ms / 1000, tz=timezone.utc).date()
            participants = course.get("participants")
            if not isinstance(participants, list):
                continue
            mine = next(
                (p for p in participants if isinstance(p, dict) and p.get("itsHim")),
                None,
            )
            if mine is None:
                continue
            place = mine.get("place")
            place = place if isinstance(place, dict) else {}
            rows.append(
                {
                    "cheval_id": cheval_ids.get(nom_cheval),
                    "nom_cheval": nom_cheval,
                    "date_course": course_date,
                    "hippodrome": _as_text(course.get("hippodrome")),
                    "nom_prix": _as_text(course.get("nomPrix")),
                    "discipline": _as_text(course.get("discipline")),
                    "allocation_eur": _as_int(course.get("allocation")),
                    "distance_m": _as_int(course.get("distance")),
                    "nb_participants": _as_int(course.get("nbParticipants")),
                    "temps_du_premier_ms": _as_int(course.get("tempsDuPremier")),
                    "place": _as_int(place.get("place")),
                    "statut_arrivee": _as_text(place.get("statusArrivee")),
                    "reduction_km_ms": _as_int(mine.get("reductionKilometrique")),
                    "distance_parcourue_m": _as_int(mine.get("distanceParcourue")),
                    "jockey": _as_text(mine.get("nomJockey")),
                }
            )
    return rows
