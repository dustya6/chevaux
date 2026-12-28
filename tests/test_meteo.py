from __future__ import annotations

from datetime import date, timedelta

import pytest

from hippo.geo import build_queries, geocode_hippodromes
from hippo.ingest import Ingestor
from hippo.meteo import MeteoReport, parse_daily, precipitations_fenetre, sync_meteo

DAY = date(2026, 6, 2)


def make_daily(start: date, end: date, precipitation: float = 1.0) -> dict:
    daily = {}
    current = start
    while current <= end:
        daily[current] = {
            "temperature_2m_min": 2.0,
            "temperature_2m_max": 10.0,
            "temperature_2m_mean": 6.0,
            "precipitation_sum": precipitation,
            "wind_speed_10m_max": 15.0,
        }
        current += timedelta(days=1)
    return daily


class StubOpenMeteo:
    def __init__(self, precipitation: float = 1.0, failing: bool = False) -> None:
        self.precipitation = precipitation
        self.failing = failing
        self.calls: list[tuple[float, float, date, date]] = []

    def daily(self, latitude: float, longitude: float, start: date, end: date):
        self.calls.append((latitude, longitude, start, end))
        if self.failing:
            import httpx

            raise httpx.ConnectError("panne simulee", request=httpx.Request("GET", "http://test"))
        return make_daily(start, end, self.precipitation)


class StubGeocoder:
    def __init__(self, coordinates: tuple[float, float] | None) -> None:
        self.coordinates = coordinates
        self.queries: list[str] = []

    def search(self, query: str):
        self.queries.append(query)
        return self.coordinates


def test_parse_daily_reads_values() -> None:
    payload = {
        "daily": {
            "time": ["2026-06-01", "2026-06-02"],
            "temperature_2m_min": [3.5, -1.0],
            "temperature_2m_max": [12.0, 8.0],
            "temperature_2m_mean": [7.25, 3.0],
            "precipitation_sum": [0.0, 4.2],
            "wind_speed_10m_max": [22.0, 31.5],
        }
    }
    parsed = parse_daily(payload)
    assert set(parsed) == {date(2026, 6, 1), date(2026, 6, 2)}
    assert parsed[date(2026, 6, 2)]["temperature_2m_min"] == -1.0
    assert parsed[date(2026, 6, 2)]["precipitation_sum"] == 4.2
    assert parsed[date(2026, 6, 1)]["temperature_2m_mean"] == pytest.approx(7.2, abs=0.1)


def test_parse_daily_tolerates_broken_payloads() -> None:
    assert parse_daily(None) == {}
    assert parse_daily({}) == {}
    assert parse_daily({"daily": {}}) == {}
    assert parse_daily({"daily": {"time": "2026-06-01"}}) == {}
    partial = parse_daily({"daily": {"time": ["2026-06-01"]}})
    assert partial[date(2026, 6, 1)]["temperature_2m_min"] is None


def test_precipitations_fenetre_sums_previous_seven_days() -> None:
    daily = make_daily(date(2026, 5, 1), date(2026, 6, 30), 2.0)
    assert precipitations_fenetre(daily, date(2026, 6, 15)) == 14.0


def test_precipitations_fenetre_excludes_the_day_itself() -> None:
    daily = make_daily(date(2026, 6, 1), date(2026, 6, 30), 1.0)
    daily[date(2026, 6, 15)] = {**daily[date(2026, 6, 15)], "precipitation_sum": 100.0}
    assert precipitations_fenetre(daily, date(2026, 6, 15)) == 7.0


def test_precipitations_fenetre_returns_none_without_data() -> None:
    assert precipitations_fenetre({}, date(2026, 6, 15)) is None


def test_build_queries_uses_long_label_first() -> None:
    queries = build_queries("VICHY", "HIPPODROME DE VICHY")
    assert queries[0] == "HIPPODROME DE VICHY, France"
    assert all("France" in query for query in queries)
    assert build_queries("VICHY", None)[0] == "Hippodrome de VICHY, France"


@pytest.fixture
def ingested(conn, programme_payload, participants_payload, performances_payload):
    client = _StubPmu(programme_payload, participants_payload["participants"], performances_payload)
    Ingestor(conn, client, trot_france_only=True, with_performances=True).ingest_day(DAY)
    return conn


class _StubPmu:
    def __init__(self, programme, participants, performances):
        self._programme = programme
        self._participants = participants
        self._performances = performances

    def programme(self, day):
        return self._programme

    def participants(self, day, num_reunion, num_course):
        return self._participants

    def performances(self, day, num_reunion, num_course):
        return self._performances


def test_geocode_stores_coordinates(ingested) -> None:
    conn = ingested
    geocoder = StubGeocoder((46.13, 3.42))
    report = geocode_hippodromes(conn, geocoder)

    assert report.demandes == 1
    assert report.trouves == 1
    row = conn.execute("select latitude, longitude, geocode_source from hippodromes").fetchone()
    assert row[0] == pytest.approx(46.13)
    assert row[1] == pytest.approx(3.42)
    assert row[2] == "nominatim"


def test_geocode_reports_failures(ingested) -> None:
    conn = ingested
    report = geocode_hippodromes(conn, StubGeocoder(None))

    assert report.trouves == 0
    assert report.echecs == 1
    assert conn.execute("select latitude from hippodromes").fetchone()[0] is None


def test_sync_meteo_stores_days_and_rain_window(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()

    client = StubOpenMeteo(precipitation=1.5)
    report = sync_meteo(conn, client)

    assert isinstance(report, MeteoReport)
    assert report.hippodromes == 1
    assert report.jours >= 1
    row = conn.execute(
        "select temperature_min_c, temperature_max_c, precipitations_mm, precipitations_7j_mm "
        "from meteos"
    ).fetchone()
    assert float(row[0]) == pytest.approx(2.0)
    assert float(row[1]) == pytest.approx(10.0)
    assert float(row[2]) == pytest.approx(1.5)
    assert float(row[3]) == pytest.approx(10.5)
    assert client.calls[0][2] == DAY - timedelta(days=7)


def test_sync_meteo_skips_already_loaded(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()
    sync_meteo(conn, StubOpenMeteo())
    report = sync_meteo(conn, StubOpenMeteo())
    assert report.ignores == 1
    assert report.hippodromes == 0


def test_sync_meteo_never_asks_for_days_after_today(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    code = conn.execute("select code from hippodromes limit 1").fetchone()[0]
    demain = date.today() + timedelta(days=1)
    for num_course in (41, 42):
        conn.execute(
            """insert into courses (date_course, num_reunion, num_course, hippodrome_code, libelle)
               values (%s, 9, %s, %s, 'PRIX DE DEMAIN')""",
            (demain, num_course, code),
        )
    conn.commit()

    client = StubOpenMeteo()
    report = sync_meteo(conn, client)

    assert report.hippodromes == 1
    assert client.calls[0][3] == date.today()


def test_sync_meteo_ignores_hippodrome_with_only_future_races(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.execute("update courses set date_course = %s", (date.today() + timedelta(days=1),))
    conn.commit()

    client = StubOpenMeteo()
    report = sync_meteo(conn, client)

    assert client.calls == []
    assert report.ignores == 1


def test_sync_meteo_records_errors(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()
    report = sync_meteo(conn, StubOpenMeteo(failing=True))
    assert report.erreurs
    assert report.hippodromes == 0


def test_meteo_view_exposes_humidity_bucket(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()
    sync_meteo(conn, StubOpenMeteo(precipitation=1.5))

    row = conn.execute("select humidite, precipitations_7j_mm from v_meteo_courses limit 1").fetchone()
    assert row[0] == "humide"
    assert float(row[1]) == pytest.approx(10.5)


def test_affinite_meteo_buckets_cold_races(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()
    sync_meteo(conn, StubOpenMeteo())

    rows = conn.execute(
        "select tranche, sum(courses) from v_affinite_meteo_cheval group by tranche"
    ).fetchall()
    buckets = {row[0]: int(row[1]) for row in rows}
    assert buckets.get("froid", 0) > 0
    assert "chaud" not in buckets


def test_disqualified_runs_stay_in_the_denominator(ingested) -> None:
    conn = ingested
    course_id = conn.execute("select id from courses order by id limit 1").fetchone()[0]
    conn.execute(
        "update partants set place = null where course_id = %s and num_pmu = 1", (course_id,)
    )
    conn.commit()

    row = conn.execute(
        "select sum(departs), sum(victoires), sum(non_classes) from v_stats_chevaux"
    ).fetchone()
    assert int(row[2]) >= 1
    total_departs = conn.execute(
        "select count(*) from partants p join courses c on c.id = p.course_id "
        "where c.arrivee_definitive and p.statut = 'PARTANT'"
    ).fetchone()[0]
    assert int(row[0]) == int(total_departs)


def test_meteo_view_separates_sources(ingested) -> None:
    conn = ingested
    conn.execute("update hippodromes set latitude = 46.13, longitude = 3.42")
    conn.commit()
    sync_meteo(conn, StubOpenMeteo())

    row = conn.execute(
        "select temperature_source, temperature_c, temperature_archive_c "
        "from v_meteo_courses limit 1"
    ).fetchone()
    assert row[0] == "pmu"
    assert float(row[1]) == pytest.approx(19.0)
    assert float(row[2]) == pytest.approx(6.0)
