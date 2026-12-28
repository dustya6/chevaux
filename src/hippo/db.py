from __future__ import annotations

from pathlib import Path
from typing import Any, Iterable, Sequence

import psycopg
from psycopg import ClientCursor, Connection
from psycopg.types.json import Jsonb

SQL_DIR = Path(__file__).resolve().parent

HIPPODROME_SQL = """
insert into hippodromes (code, libelle_court, libelle_long)
values (%(code)s, %(libelle_court)s, %(libelle_long)s)
on conflict (code) do update
set libelle_court = excluded.libelle_court,
    libelle_long = excluded.libelle_long
"""

REUNION_SQL = """
insert into reunions (date_course, num_officiel, hippodrome_code, pays, nature, audience,
                      statut, specialites, meteo_temperature_c, meteo_vent_kmh,
                      meteo_direction_vent, meteo_nebulosite_code, meteo_nebulosite,
                      meteo_prevision_at)
values (%(date_course)s, %(num_officiel)s, %(hippodrome_code)s, %(pays)s, %(nature)s,
        %(audience)s, %(statut)s, %(specialites)s, %(meteo_temperature_c)s,
        %(meteo_vent_kmh)s, %(meteo_direction_vent)s, %(meteo_nebulosite_code)s,
        %(meteo_nebulosite)s, %(meteo_prevision_at)s)
on conflict (date_course, num_officiel) do update
set hippodrome_code = excluded.hippodrome_code,
    pays = excluded.pays,
    nature = excluded.nature,
    audience = excluded.audience,
    statut = excluded.statut,
    specialites = excluded.specialites,
    meteo_temperature_c = coalesce(excluded.meteo_temperature_c, reunions.meteo_temperature_c),
    meteo_vent_kmh = coalesce(excluded.meteo_vent_kmh, reunions.meteo_vent_kmh),
    meteo_direction_vent = coalesce(excluded.meteo_direction_vent, reunions.meteo_direction_vent),
    meteo_nebulosite_code = coalesce(excluded.meteo_nebulosite_code, reunions.meteo_nebulosite_code),
    meteo_nebulosite = coalesce(excluded.meteo_nebulosite, reunions.meteo_nebulosite),
    meteo_prevision_at = coalesce(excluded.meteo_prevision_at, reunions.meteo_prevision_at)
"""

COURSE_SQL = """
insert into courses (date_course, num_reunion, num_course, hippodrome_code, libelle,
                     libelle_court, discipline, specialite, distance_m, allocation_eur,
                     heure_depart, nb_declares_partants, statut, conditions,
                     arrivee_definitive, ordre_arrivee)
values (%(date_course)s, %(num_reunion)s, %(num_course)s, %(hippodrome_code)s, %(libelle)s,
        %(libelle_court)s, %(discipline)s, %(specialite)s, %(distance_m)s, %(allocation_eur)s,
        %(heure_depart)s, %(nb_declares_partants)s, %(statut)s, %(conditions)s,
        %(arrivee_definitive)s, %(ordre_arrivee)s)
on conflict (date_course, num_reunion, num_course) do update
set hippodrome_code = excluded.hippodrome_code,
    libelle = excluded.libelle,
    libelle_court = excluded.libelle_court,
    discipline = excluded.discipline,
    specialite = excluded.specialite,
    distance_m = excluded.distance_m,
    allocation_eur = excluded.allocation_eur,
    heure_depart = excluded.heure_depart,
    nb_declares_partants = excluded.nb_declares_partants,
    statut = excluded.statut,
    conditions = excluded.conditions,
    arrivee_definitive = excluded.arrivee_definitive,
    ordre_arrivee = coalesce(excluded.ordre_arrivee, courses.ordre_arrivee),
    updated_at = now()
returning id
"""

CHEVAL_SQL = """
insert into chevaux (id_cheval, nom, pere, mere, race, sexe, robe)
values (%(id_cheval)s, %(nom)s, %(pere)s, %(mere)s, %(race)s, %(sexe)s, %(robe)s)
on conflict (id_cheval) do update
set nom = excluded.nom,
    pere = excluded.pere,
    mere = excluded.mere,
    race = excluded.race,
    sexe = excluded.sexe,
    robe = excluded.robe,
    updated_at = now()
"""

PARTANT_SQL = """
insert into partants (course_id, num_pmu, cheval_id, nom, age, sexe, race, driver,
                      entraineur, eleveur, proprietaire, deferre, oeilleres, musique,
                      nb_courses, nb_victoires, nb_places, nb_places_2, nb_places_3,
                      gains_carriere_centimes, gains_victoires_centimes,
                      gains_place_centimes, gains_annee_centimes,
                      gains_annee_precedente_centimes, place, statut, cote_direct,
                      cote_reference, reduction_km_ms, temps_obtenu_ms)
values (%(course_id)s, %(num_pmu)s, %(cheval_id)s, %(nom)s, %(age)s, %(sexe)s, %(race)s,
        %(driver)s, %(entraineur)s, %(eleveur)s, %(proprietaire)s, %(deferre)s,
        %(oeilleres)s, %(musique)s, %(nb_courses)s, %(nb_victoires)s, %(nb_places)s,
        %(nb_places_2)s, %(nb_places_3)s, %(gains_carriere_centimes)s,
        %(gains_victoires_centimes)s, %(gains_place_centimes)s,
        %(gains_annee_centimes)s, %(gains_annee_precedente_centimes)s, %(place)s,
        %(statut)s, %(cote_direct)s, %(cote_reference)s, %(reduction_km_ms)s,
        %(temps_obtenu_ms)s)
on conflict (course_id, num_pmu) do update
set cheval_id = excluded.cheval_id,
    nom = excluded.nom,
    age = excluded.age,
    sexe = excluded.sexe,
    race = excluded.race,
    driver = excluded.driver,
    entraineur = excluded.entraineur,
    eleveur = excluded.eleveur,
    proprietaire = excluded.proprietaire,
    deferre = excluded.deferre,
    oeilleres = excluded.oeilleres,
    musique = excluded.musique,
    nb_courses = excluded.nb_courses,
    nb_victoires = excluded.nb_victoires,
    nb_places = excluded.nb_places,
    nb_places_2 = excluded.nb_places_2,
    nb_places_3 = excluded.nb_places_3,
    gains_carriere_centimes = excluded.gains_carriere_centimes,
    gains_victoires_centimes = excluded.gains_victoires_centimes,
    gains_place_centimes = excluded.gains_place_centimes,
    gains_annee_centimes = excluded.gains_annee_centimes,
    gains_annee_precedente_centimes = excluded.gains_annee_precedente_centimes,
    place = coalesce(excluded.place, partants.place),
    statut = excluded.statut,
    cote_direct = coalesce(excluded.cote_direct, partants.cote_direct),
    cote_reference = coalesce(excluded.cote_reference, partants.cote_reference),
    reduction_km_ms = coalesce(excluded.reduction_km_ms, partants.reduction_km_ms),
    temps_obtenu_ms = coalesce(excluded.temps_obtenu_ms, partants.temps_obtenu_ms)
"""

PERFORMANCE_SQL = """
insert into performances (cheval_id, nom_cheval, date_course, hippodrome, nom_prix,
                          discipline, allocation_eur, distance_m, nb_participants,
                          temps_du_premier_ms, place, statut_arrivee, reduction_km_ms,
                          distance_parcourue_m, jockey)
values (%(cheval_id)s, %(nom_cheval)s, %(date_course)s, %(hippodrome)s, %(nom_prix)s,
        %(discipline)s, %(allocation_eur)s, %(distance_m)s, %(nb_participants)s,
        %(temps_du_premier_ms)s, %(place)s, %(statut_arrivee)s, %(reduction_km_ms)s,
        %(distance_parcourue_m)s, %(jockey)s)
on conflict (nom_cheval, date_course, hippodrome, nom_prix) do update
set place = coalesce(excluded.place, performances.place),
    reduction_km_ms = coalesce(excluded.reduction_km_ms, performances.reduction_km_ms),
    distance_parcourue_m = coalesce(excluded.distance_parcourue_m, performances.distance_parcourue_m),
    jockey = coalesce(excluded.jockey, performances.jockey),
    cheval_id = coalesce(excluded.cheval_id, performances.cheval_id)
"""


def connect(dsn: str) -> Connection:
    return psycopg.connect(dsn, autocommit=False)


def run_sql_file(conn: Connection, path: Path) -> None:
    cursor = ClientCursor(conn)
    try:
        cursor.execute(path.read_text(encoding="utf-8"))
    finally:
        cursor.close()


def init_db(conn: Connection) -> None:
    run_sql_file(conn, SQL_DIR / "schema.sql")
    run_sql_file(conn, SQL_DIR / "views.sql")
    conn.commit()


def _executemany(conn: Connection, sql: str, rows: Sequence[dict[str, Any]]) -> int:
    if not rows:
        return 0
    with conn.cursor() as cur:
        cur.executemany(sql, rows)
    return len(rows)


def upsert_hippodrome(conn: Connection, row: dict[str, Any]) -> None:
    conn.execute(HIPPODROME_SQL, row)


def upsert_reunion(conn: Connection, row: dict[str, Any]) -> None:
    conn.execute(REUNION_SQL, row)


def upsert_course(conn: Connection, row: dict[str, Any]) -> int:
    data = dict(row)
    ordre_arrivee = data.get("ordre_arrivee")
    data["ordre_arrivee"] = Jsonb(ordre_arrivee) if ordre_arrivee is not None else None
    with conn.cursor() as cur:
        cur.execute(COURSE_SQL, data)
        result = cur.fetchone()
    return int(result[0])


def upsert_chevaux(conn: Connection, rows: Iterable[dict[str, Any]]) -> int:
    return _executemany(conn, CHEVAL_SQL, list(rows))


def upsert_partants(conn: Connection, rows: Iterable[dict[str, Any]]) -> int:
    return _executemany(conn, PARTANT_SQL, list(rows))


COTE_HISTORIQUE_SQL = """
insert into cotes_historique (course_id, num_pmu, cote)
select %(course_id)s, %(num_pmu)s, %(cote)s
where not exists (
    select 1 from cotes_historique
    where course_id = %(course_id)s and num_pmu = %(num_pmu)s and cote = %(cote)s
)
"""


def insert_cotes(conn: Connection, rows: Iterable[dict[str, Any]]) -> int:
    return _executemany(conn, COTE_HISTORIQUE_SQL, list(rows))


def upsert_performances(conn: Connection, rows: Iterable[dict[str, Any]]) -> int:
    return _executemany(conn, PERFORMANCE_SQL, list(rows))
