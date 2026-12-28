from __future__ import annotations

from datetime import date

from hippo import db
from hippo.ingest import Ingestor
from hippo.pmu import PmuError


class StubClient:
    def __init__(self, programme, participants, performances, error: Exception | None = None):
        self._programme = programme
        self._participants = participants
        self._performances = performances
        self._error = error

    def programme(self, day: date):
        return self._programme

    def participants(self, day: date, num_reunion: int, num_course: int):
        if self._error is not None:
            raise self._error
        return self._participants

    def performances(self, day: date, num_reunion: int, num_course: int):
        if self._error is not None:
            raise self._error
        return self._performances


DAY = date(2026, 6, 2)


def scalar(conn, sql: str, params=None):
    return conn.execute(sql, params).fetchone()[0]


def test_init_db_is_idempotent(conn) -> None:
    db.init_db(conn)
    db.init_db(conn)
    assert scalar(conn, "select count(*) from courses") == 0


def test_ingest_day_loads_courses_partants_and_performances(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    ingestor = Ingestor(conn, client, trot_france_only=True, with_performances=True)

    report = ingestor.ingest_day(DAY)

    assert report.skipped is False
    assert report.errors == []
    assert report.reunions == 1
    assert report.courses == len(programme_payload["reunions"][0]["courses"])
    assert report.partants == len(programme_payload["reunions"][0]["courses"]) * 3
    assert scalar(conn, "select count(*) from chevaux") == 3
    assert scalar(conn, "select count(*) from partants") == report.partants
    assert scalar(conn, "select count(*) from courses") == report.courses
    assert scalar(conn, "select count(*) from reunions") == 1
    assert scalar(conn, "select count(*) from hippodromes") == 1


def test_ingest_is_idempotent(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    ingestor = Ingestor(conn, client, trot_france_only=True, with_performances=True)
    ingestor.ingest_day(DAY)
    counts = [
        scalar(conn, "select count(*) from courses"),
        scalar(conn, "select count(*) from partants"),
        scalar(conn, "select count(*) from chevaux"),
        scalar(conn, "select count(*) from performances"),
    ]
    ingestor.ingest_day(DAY)
    assert counts == [
        scalar(conn, "select count(*) from courses"),
        scalar(conn, "select count(*) from partants"),
        scalar(conn, "select count(*) from chevaux"),
        scalar(conn, "select count(*) from performances"),
    ]


def test_results_are_stored(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)

    assert scalar(conn, "select count(*) from courses where arrivee_definitive") >= 1
    assert scalar(conn, "select count(*) from partants where place is not null") > 0
    assert scalar(conn, "select count(*) from partants where cote_direct is not null") >= 0
    assert scalar(conn, "select count(*) from partants where reduction_km_ms is not null") > 0
    assert scalar(conn, "select count(*) from reunions where meteo_temperature_c is not null") > 0
    assert scalar(conn, "select count(*) from courses where conditions is not null") > 0
    assert scalar(conn, "select count(*) from v_trot_france") == scalar(
        conn, "select count(*) from courses"
    )


def test_performances_link_to_chevaux(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)

    names = {partant["nom"] for partant in participants_payload["participants"]}
    expected = sum(
        1 for entry in performances_payload["participants"] if entry["nomCheval"] in names
    )
    linked = scalar(conn, "select count(*) from performances where cheval_id is not null")
    assert linked == expected
    assert scalar(conn, "select count(*) from performances where reduction_km_ms is not null") > 0


def test_stats_views_return_data(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)

    assert scalar(conn, "select count(*) from v_stats_drivers") > 0
    assert scalar(conn, "select count(*) from v_stats_entraineurs") > 0
    assert scalar(conn, "select count(*) from v_stats_chevaux") > 0
    assert scalar(conn, "select count(*) from v_stats_deferrage") > 0
    assert scalar(conn, "select count(*) from v_partants_courses") > 0


def test_foreign_reunions_are_skipped(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    foreign = {
        "date": programme_payload["date"],
        "reunions": [
            {
                **programme_payload["reunions"][0],
                "pays": {"code": "CHI", "libelle": "CHILI"},
            }
        ],
    }
    client = StubClient(foreign, participants_payload["participants"], performances_payload)
    report = Ingestor(conn, client, trot_france_only=True).ingest_day(DAY)

    assert report.courses == 0
    assert scalar(conn, "select count(*) from courses") == 0


def test_empty_programme_is_reported_as_skipped(conn) -> None:
    client = StubClient(None, [], None)
    report = Ingestor(conn, client, trot_france_only=True).ingest_day(date(2026, 12, 31))

    assert report.skipped is True
    assert report.courses == 0


def test_collection_errors_are_captured(
    conn, programme_payload, participants_payload, performances_payload
) -> None:

    client = StubClient(
        programme_payload,
        participants_payload["participants"],
        performances_payload,
        error=PmuError("panne simulee"),
    )
    report = Ingestor(conn, client, trot_france_only=True).ingest_day(DAY)

    assert report.errors
    assert report.courses >= 1
    assert report.partants == 0


def test_date_range_covers_bounds() -> None:
    from hippo.ingest import date_range

    days = list(date_range(date(2026, 1, 1), date(2026, 1, 4)))
    assert len(days) == 4
    assert days[0] == date(2026, 1, 1)
    assert days[-1] == date(2026, 1, 4)
    assert list(date_range(date(2026, 1, 2), date(2026, 1, 1))) == []


def _participants_avec_cotes(participants_payload, direct: float, reference: float):
    participants = []
    for index, partant in enumerate(participants_payload["participants"]):
        copie = dict(partant)
        copie["dernierRapportDirect"] = {"rapport": direct + index}
        copie["dernierRapportReference"] = {"rapport": reference + index}
        participants.append(copie)
    return participants


def test_ingest_stores_reference_odds_and_history(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    participants = _participants_avec_cotes(participants_payload, 4.0, 3.0)
    client = StubClient(programme_payload, participants, performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)

    assert scalar(conn, "select count(*) from partants where cote_reference is not null") == 6
    assert scalar(conn, "select count(*) from cotes_historique") == scalar(
        conn, "select count(*) from partants where cote_direct is not null"
    )
    reference = scalar(conn, "select min(cote_reference) from partants")
    assert float(reference) == 3.0


def test_odds_history_does_not_repeat_identical_values(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    participants = _participants_avec_cotes(participants_payload, 4.0, 3.0)
    client = StubClient(programme_payload, participants, performances_payload)
    ingestor = Ingestor(conn, client, trot_france_only=True, with_performances=True)
    ingestor.ingest_day(DAY)
    premiere_mesure = scalar(conn, "select count(*) from cotes_historique")

    ingestor.ingest_day(DAY)

    assert scalar(conn, "select count(*) from cotes_historique") == premiere_mesure


def test_odds_history_records_a_new_value(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    Ingestor(
        conn,
        StubClient(
            programme_payload,
            _participants_avec_cotes(participants_payload, 4.0, 3.0),
            performances_payload,
        ),
        trot_france_only=True,
        with_performances=True,
    ).ingest_day(DAY)
    premiere_mesure = scalar(conn, "select count(*) from cotes_historique")

    Ingestor(
        conn,
        StubClient(
            programme_payload,
            _participants_avec_cotes(participants_payload, 2.5, 3.0),
            performances_payload,
        ),
        trot_france_only=True,
        with_performances=True,
    ).ingest_day(DAY)

    assert scalar(conn, "select count(*) from cotes_historique") > premiere_mesure
    assert scalar(conn, "select count(*) from cotes_historique where cote = 2.5") == 2


def test_cote_mouvement_view_compares_first_and_last(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    Ingestor(
        conn,
        StubClient(
            programme_payload,
            _participants_avec_cotes(participants_payload, 6.0, 6.0),
            performances_payload,
        ),
        trot_france_only=True,
        with_performances=True,
    ).ingest_day(DAY)
    Ingestor(
        conn,
        StubClient(
            programme_payload,
            _participants_avec_cotes(participants_payload, 3.0, 6.0),
            performances_payload,
        ),
        trot_france_only=True,
        with_performances=True,
    ).ingest_day(DAY)

    ligne = conn.execute(
        "select cote_ouverture, cote_derniere, releves from v_cote_mouvement order by num_pmu limit 1"
    ).fetchone()
    assert float(ligne[0]) == 6.0
    assert float(ligne[1]) == 3.0
    assert ligne[2] == 2


def test_init_db_migrates_a_database_without_odds_columns(conn) -> None:
    conn.execute("alter table partants drop column if exists cote_reference cascade")
    conn.execute("drop table if exists cotes_historique cascade")
    conn.commit()

    db.init_db(conn)

    colonne = scalar(
        conn,
        """select count(*) from information_schema.columns
           where table_name = 'partants' and column_name = 'cote_reference'""",
    )
    table = scalar(
        conn,
        "select count(*) from information_schema.tables where table_name = 'cotes_historique'",
    )
    vue = scalar(
        conn,
        "select count(*) from information_schema.views where table_name = 'v_cote_mouvement'",
    )
    assert colonne == 1
    assert table == 1
    assert vue == 1


def test_ferrage_cheval_view_aggregates_runs_and_wins(
    conn, programme_payload, participants_payload, performances_payload
) -> None:
    client = StubClient(programme_payload, participants_payload["participants"], performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)

    total = scalar(
        conn,
        """select count(*) from partants p join courses c on c.id = p.course_id
           where c.arrivee_definitive and c.specialite like 'TROT%'
             and p.statut = 'PARTANT' and p.cheval_id is not null and p.deferre is not null""",
    )
    lignes = conn.execute("select courses, victoires from v_stats_ferrage_cheval").fetchall()
    assert lignes, "la vue doit contenir au moins une ligne"
    assert sum(ligne[0] for ligne in lignes) == total
    assert all(ligne[1] <= ligne[0] for ligne in lignes)


def test_init_db_rebuilds_a_view_whose_columns_moved(conn) -> None:
    conn.execute("drop view if exists v_pronostics cascade")
    conn.execute("create view v_pronostics as select 1::bigint as course_id")
    conn.commit()

    db.init_db(conn)

    colonnes = [
        ligne[0]
        for ligne in conn.execute(
            """select column_name from information_schema.columns
               where table_name = 'v_pronostics'"""
        ).fetchall()
    ]
    assert "cote_reference" in colonnes
    assert "proba_marche" in colonnes
