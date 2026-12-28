from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any, Callable, Iterator

from psycopg import Connection

from . import db
from .normalize import (
    cheval_row,
    country_code,
    course_row,
    hippodrome_row,
    is_trot,
    partant_row,
    performance_rows,
    places_from_arrivee,
    reunion_row,
)
from .pmu import PmuClient, PmuError


@dataclass
class DayReport:
    day: date
    reunions: int = 0
    courses: int = 0
    partants: int = 0
    performances: int = 0
    skipped: bool = False
    errors: list[str] = field(default_factory=list)


def date_range(start: date, end: date) -> Iterator[date]:
    current = start
    while current <= end:
        yield current
        current += timedelta(days=1)


class Ingestor:
    def __init__(
        self,
        conn: Connection,
        client: PmuClient,
        trot_france_only: bool = False,
        with_performances: bool = True,
    ) -> None:
        self._conn = conn
        self._client = client
        self._trot_france_only = trot_france_only
        self._with_performances = with_performances

    def ingest_day(self, day: date) -> DayReport:
        report = DayReport(day=day)
        try:
            programme = self._client.programme(day)
        except PmuError as exc:
            report.skipped = True
            report.errors.append(str(exc))
            return report
        if not programme:
            report.skipped = True
            return report
        for reunion in programme.get("reunions") or []:
            if not isinstance(reunion, dict):
                continue
            if not self._include_reunion(reunion):
                continue
            self._ingest_reunion(day, reunion, report)
        self._conn.commit()
        return report

    def ingest_range(
        self,
        start: date,
        end: date,
        on_report: Callable[[DayReport], None] | None = None,
    ) -> list[DayReport]:
        reports: list[DayReport] = []
        for day in date_range(start, end):
            report = self.ingest_day(day)
            reports.append(report)
            if on_report is not None:
                on_report(report)
        return reports

    def _include_reunion(self, reunion: dict[str, Any]) -> bool:
        if not self._trot_france_only:
            return True
        if country_code(reunion.get("pays")) != "FRA":
            return False
        specialites = reunion.get("specialites")
        if isinstance(specialites, list) and specialites:
            return any(is_trot(specialite) for specialite in specialites)
        return True

    def _include_course(self, course: dict[str, Any]) -> bool:
        if not self._trot_france_only:
            return True
        return is_trot(course.get("specialite"))

    def _ingest_reunion(
        self, day: date, reunion: dict[str, Any], report: DayReport
    ) -> None:
        hippodrome = hippodrome_row(reunion)
        if hippodrome is not None:
            db.upsert_hippodrome(self._conn, hippodrome)
        reunion_data = reunion_row(day, reunion)
        if reunion_data is None:
            return
        db.upsert_reunion(self._conn, reunion_data)
        report.reunions += 1
        for course in reunion.get("courses") or []:
            if not isinstance(course, dict):
                continue
            if not self._include_course(course):
                continue
            self._ingest_course(day, reunion, course, report)

    def _ingest_course(
        self,
        day: date,
        reunion: dict[str, Any],
        course: dict[str, Any],
        report: DayReport,
    ) -> None:
        data = course_row(day, reunion, course)
        if data is None:
            return
        course_id = db.upsert_course(self._conn, data)
        report.courses += 1
        places = places_from_arrivee(course.get("ordreArrivee"))
        try:
            participants = self._client.participants(
                day, data["num_reunion"], data["num_course"]
            )
        except PmuError as exc:
            report.errors.append(str(exc))
            return
        chevaux = []
        partants = []
        for partant in participants:
            if not isinstance(partant, dict):
                continue
            cheval = cheval_row(partant)
            if cheval is not None:
                chevaux.append(cheval)
            row = partant_row(course_id, partant, places)
            if row is not None:
                partants.append(row)
        db.upsert_chevaux(self._conn, chevaux)
        report.partants += db.upsert_partants(self._conn, partants)
        db.insert_cotes(
            self._conn,
            [
                {
                    "course_id": row["course_id"],
                    "num_pmu": row["num_pmu"],
                    "cote": row["cote_direct"],
                }
                for row in partants
                if row.get("cote_direct") is not None
            ],
        )
        if not self._with_performances or not participants:
            return
        cheval_ids = {cheval["nom"]: cheval["id_cheval"] for cheval in chevaux}
        try:
            payload = self._client.performances(
                day, data["num_reunion"], data["num_course"]
            )
        except PmuError as exc:
            report.errors.append(str(exc))
            return
        report.performances += db.upsert_performances(
            self._conn, performance_rows(payload, cheval_ids)
        )
