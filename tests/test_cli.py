from __future__ import annotations

from datetime import date

import pytest

from hippo import cli


class _StubPmuClient:
    def __init__(self, programme, participants, performances) -> None:
        self._programme = programme
        self._participants = participants
        self._performances = performances

    def __call__(self, *_args, **_kwargs):
        return self

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        return False

    def close(self) -> None:
        return None

    def programme(self, day):
        return self._programme

    def participants(self, day, num_reunion, num_course):
        return self._participants

    def performances(self, day, num_reunion, num_course):
        return self._performances


@pytest.fixture
def stub_client(monkeypatch, programme_payload, participants_payload, performances_payload):
    stub = _StubPmuClient(
        programme_payload, participants_payload["participants"], performances_payload
    )
    monkeypatch.setattr(cli, "PmuClient", stub)
    return stub


def _jours(conn) -> list[date]:
    rows = conn.execute(
        "select distinct date_course from courses order by date_course"
    ).fetchall()
    return [row[0] for row in rows]


def test_ingest_day_collects_only_the_requested_day(conn, dsn, stub_client) -> None:
    code = cli.main(["ingest-day", "--date", "2026-06-02", "--dsn", dsn])

    assert code == 0
    assert _jours(conn) == [date(2026, 6, 2)]


def test_ingest_day_days_option_reaches_the_next_day(conn, dsn, stub_client) -> None:
    code = cli.main(["ingest-day", "--date", "2026-06-02", "--days", "2", "--dsn", dsn])

    assert code == 0
    assert _jours(conn) == [date(2026, 6, 2), date(2026, 6, 3)]


def test_ingest_day_days_option_collects_a_run_of_days(conn, dsn, stub_client) -> None:
    code = cli.main(["ingest-day", "--date", "2026-06-02", "--days", "3", "--dsn", dsn])

    assert code == 0
    assert _jours(conn) == [date(2026, 6, 2), date(2026, 6, 3), date(2026, 6, 4)]


def test_ingest_day_rejects_a_non_positive_horizon() -> None:
    with pytest.raises(SystemExit):
        cli.main(["ingest-day", "--days", "0", "--dsn", "postgresql://x/y"])
