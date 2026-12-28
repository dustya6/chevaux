from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

import httpx
from psycopg import Connection

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
DAILY_FIELDS = (
    "temperature_2m_min",
    "temperature_2m_max",
    "temperature_2m_mean",
    "precipitation_sum",
    "wind_speed_10m_max",
)
FENETRE_PLUIE_JOURS = 7

METEO_SQL = """
insert into meteos (hippodrome_code, date_course, temperature_min_c, temperature_max_c,
                    temperature_moyenne_c, precipitations_mm, vent_max_kmh,
                    precipitations_7j_mm, source)
values (%(hippodrome_code)s, %(date_course)s, %(temperature_min_c)s, %(temperature_max_c)s,
        %(temperature_moyenne_c)s, %(precipitations_mm)s, %(vent_max_kmh)s,
        %(precipitations_7j_mm)s, %(source)s)
on conflict (hippodrome_code, date_course) do update
set temperature_min_c = excluded.temperature_min_c,
    temperature_max_c = excluded.temperature_max_c,
    temperature_moyenne_c = excluded.temperature_moyenne_c,
    precipitations_mm = excluded.precipitations_mm,
    vent_max_kmh = excluded.vent_max_kmh,
    precipitations_7j_mm = excluded.precipitations_7j_mm,
    source = excluded.source,
    collected_at = now()
"""


@dataclass
class MeteoReport:
    hippodromes: int = 0
    jours: int = 0
    ignores: int = 0
    erreurs: list[str] = field(default_factory=list)


def _as_float(value: Any) -> float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return round(float(value), 1)
    return None


def parse_daily(payload: Any) -> dict[date, dict[str, float | None]]:
    if not isinstance(payload, dict):
        return {}
    daily = payload.get("daily")
    if not isinstance(daily, dict):
        return {}
    times = daily.get("time")
    if not isinstance(times, list):
        return {}
    columns: dict[str, list[Any]] = {}
    for field_name in DAILY_FIELDS:
        values = daily.get(field_name)
        columns[field_name] = values if isinstance(values, list) else []
    parsed: dict[date, dict[str, float | None]] = {}
    for index, raw_day in enumerate(times):
        if not isinstance(raw_day, str):
            continue
        try:
            day = date.fromisoformat(raw_day)
        except ValueError:
            continue
        entry: dict[str, float | None] = {}
        for field_name in DAILY_FIELDS:
            column = columns[field_name]
            value = column[index] if index < len(column) else None
            entry[field_name] = _as_float(value)
        parsed[day] = entry
    return parsed


def precipitations_fenetre(
    daily: dict[date, dict[str, float | None]],
    jour: date,
    jours: int = FENETRE_PLUIE_JOURS,
) -> float | None:
    total = 0.0
    connues = 0
    for offset in range(1, jours + 1):
        entry = daily.get(jour - timedelta(days=offset))
        if entry is None:
            continue
        value = entry.get("precipitation_sum")
        if value is None:
            continue
        total += value
        connues += 1
    if connues == 0:
        return None
    return round(total, 1)


class OpenMeteoClient:
    def __init__(
        self,
        timeout: float = 30.0,
        min_interval: float = 0.3,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._min_interval = min_interval
        self._last_call = 0.0
        self._http = http_client or httpx.Client(
            timeout=timeout,
            headers={"User-Agent": "chevaux-meteo/0.1 (+https://github.com/dustya6/chevaux)"},
        )

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> OpenMeteoClient:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _throttle(self) -> None:
        elapsed = time.monotonic() - self._last_call
        if elapsed < self._min_interval:
            time.sleep(self._min_interval - elapsed)
        self._last_call = time.monotonic()

    def daily(
        self, latitude: float, longitude: float, start: date, end: date
    ) -> dict[date, dict[str, float | None]]:
        self._throttle()
        response = self._http.get(
            ARCHIVE_URL,
            params={
                "latitude": latitude,
                "longitude": longitude,
                "start_date": start.isoformat(),
                "end_date": end.isoformat(),
                "daily": ",".join(DAILY_FIELDS),
                "timezone": "Europe/Paris",
            },
        )
        response.raise_for_status()
        return parse_daily(response.json())


def hippodrome_plages(conn: Connection) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        select h.code,
               h.latitude,
               h.longitude,
               min(c.date_course) as debut,
               max(c.date_course) as fin,
               array_agg(distinct c.date_course order by c.date_course) as dates
        from hippodromes h
        join courses c on c.hippodrome_code = h.code
        where h.latitude is not null
          and h.longitude is not null
        group by h.code, h.latitude, h.longitude
        order by h.code
        """
    ).fetchall()
    return [
        {
            "code": row[0],
            "latitude": float(row[1]),
            "longitude": float(row[2]),
            "debut": row[3],
            "fin": row[4],
            "dates": list(row[5]),
        }
        for row in rows
    ]


def meteo_connue(conn: Connection) -> dict[str, date]:
    rows = conn.execute(
        "select hippodrome_code, max(date_course) from meteos group by hippodrome_code"
    ).fetchall()
    return {row[0]: row[1] for row in rows}


def sync_meteo(
    conn: Connection,
    client: OpenMeteoClient,
    limit: int | None = None,
    force: bool = False,
) -> MeteoReport:
    report = MeteoReport()
    deja = {} if force else meteo_connue(conn)
    plages = hippodrome_plages(conn)
    if limit is not None:
        plages = plages[:limit]
    aujourdhui = date.today()
    for plage in plages:
        fin = min(plage["fin"], aujourdhui)
        if fin < plage["debut"]:
            report.ignores += 1
            continue
        if not force and deja.get(plage["code"], date.min) >= fin:
            report.ignores += 1
            continue
        start = plage["debut"] - timedelta(days=FENETRE_PLUIE_JOURS)
        end = fin
        try:
            daily = client.daily(plage["latitude"], plage["longitude"], start, end)
        except httpx.HTTPError as exc:
            report.erreurs.append(f"{plage['code']}: {exc}")
            continue
        rows = []
        for day in plage["dates"]:
            entry = daily.get(day)
            if entry is None:
                continue
            rows.append(
                {
                    "hippodrome_code": plage["code"],
                    "date_course": day,
                    "temperature_min_c": entry.get("temperature_2m_min"),
                    "temperature_max_c": entry.get("temperature_2m_max"),
                    "temperature_moyenne_c": entry.get("temperature_2m_mean"),
                    "precipitations_mm": entry.get("precipitation_sum"),
                    "vent_max_kmh": entry.get("wind_speed_10m_max"),
                    "precipitations_7j_mm": precipitations_fenetre(daily, day),
                    "source": "open-meteo-archive",
                }
            )
        if not rows:
            continue
        with conn.cursor() as cur:
            cur.executemany(METEO_SQL, rows)
        conn.commit()
        report.hippodromes += 1
        report.jours += len(rows)
    return report
