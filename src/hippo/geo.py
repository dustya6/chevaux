from __future__ import annotations

import time
from dataclasses import dataclass, field

import httpx
from psycopg import Connection

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "chevaux-hippodromes/0.1 (+https://github.com/dustya6/chevaux)"


@dataclass
class GeocodeReport:
    demandes: int = 0
    trouves: int = 0
    echecs: int = 0
    erreurs: list[str] = field(default_factory=list)


def build_queries(libelle_court: str, libelle_long: str | None) -> list[str]:
    queries: list[str] = []
    if libelle_long and libelle_long.strip():
        queries.append(f"{libelle_long.strip()}, France")
    queries.append(f"Hippodrome de {libelle_court}, France")
    queries.append(f"{libelle_court} hippodrome, France")
    return queries


class NominatimGeocoder:
    def __init__(
        self,
        min_interval: float = 1.1,
        timeout: float = 20.0,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._min_interval = min_interval
        self._last_call = 0.0
        self._http = http_client or httpx.Client(
            timeout=timeout,
            headers={"User-Agent": USER_AGENT},
        )

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> NominatimGeocoder:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _throttle(self) -> None:
        elapsed = time.monotonic() - self._last_call
        if elapsed < self._min_interval:
            time.sleep(self._min_interval - elapsed)
        self._last_call = time.monotonic()

    def search(self, query: str) -> tuple[float, float] | None:
        self._throttle()
        response = self._http.get(
            NOMINATIM_URL,
            params={"q": query, "format": "jsonv2", "limit": 1},
        )
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, list) or not payload:
            return None
        first = payload[0]
        try:
            latitude = float(first["lat"])
            longitude = float(first["lon"])
        except (KeyError, TypeError, ValueError):
            return None
        return latitude, longitude


def pending_hippodromes(
    conn: Connection, limit: int | None = None, force: bool = False
) -> list[tuple[str, str, str | None]]:
    sql = """
        select code, libelle_court, libelle_long
        from hippodromes
        where %(force)s or latitude is null
        order by code
    """
    if limit is not None:
        sql += " limit %(limit)s"
    rows = conn.execute(sql, {"force": force, "limit": limit}).fetchall()
    return [(row[0], row[1], row[2]) for row in rows]


def geocode_hippodromes(
    conn: Connection,
    geocoder: NominatimGeocoder,
    limit: int | None = None,
    force: bool = False,
) -> GeocodeReport:
    report = GeocodeReport()
    for code, libelle_court, libelle_long in pending_hippodromes(conn, limit, force):
        report.demandes += 1
        found: tuple[float, float] | None = None
        try:
            for query in build_queries(libelle_court, libelle_long):
                found = geocoder.search(query)
                if found is not None:
                    break
        except httpx.HTTPError as exc:
            report.erreurs.append(f"{code}: {exc}")
            continue
        if found is None:
            report.echecs += 1
            continue
        latitude, longitude = found
        conn.execute(
            """
            update hippodromes
            set latitude = %(latitude)s,
                longitude = %(longitude)s,
                geocode_source = 'nominatim',
                geocoded_at = now()
            where code = %(code)s
            """,
            {"latitude": latitude, "longitude": longitude, "code": code},
        )
        conn.commit()
        report.trouves += 1
    return report
