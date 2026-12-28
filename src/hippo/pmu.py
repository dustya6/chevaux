from __future__ import annotations

import time
from datetime import date
from typing import Any

import httpx

from .normalize import format_pmu_date


class PmuError(RuntimeError):
    pass


class PmuClient:
    def __init__(
        self,
        base_urls: tuple[str, ...],
        api_version: str = "61",
        timeout: float = 20.0,
        retries: int = 3,
        min_interval: float = 0.25,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._base_urls = base_urls
        self._api_version = api_version
        self._retries = retries
        self._min_interval = min_interval
        self._last_call = 0.0
        self._http = http_client or httpx.Client(
            timeout=timeout,
            headers={"User-Agent": "hippo-collector/0.1"},
        )

    def close(self) -> None:
        self._http.close()

    def __enter__(self) -> PmuClient:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _path(self, suffix: str) -> str:
        return f"/rest/client/{self._api_version}/programme/{suffix}"

    def _throttle(self) -> None:
        elapsed = time.monotonic() - self._last_call
        if elapsed < self._min_interval:
            time.sleep(self._min_interval - elapsed)
        self._last_call = time.monotonic()

    def _get(self, suffix: str) -> Any:
        errors: list[str] = []
        for base_url in self._base_urls:
            url = base_url + self._path(suffix)
            for _ in range(self._retries):
                self._throttle()
                try:
                    response = self._http.get(url)
                except httpx.HTTPError as exc:
                    errors.append(f"{url} -> {exc}")
                    continue
                if response.status_code == 404:
                    return None
                if response.status_code != 200:
                    errors.append(f"{url} -> HTTP {response.status_code}")
                    continue
                if not response.content:
                    return None
                try:
                    return response.json()
                except ValueError:
                    errors.append(f"{url} -> reponse non JSON")
                    continue
        raise PmuError(f"echec de collecte pour {suffix}: {'; '.join(errors[-3:])}")

    def programme(self, day: date) -> dict[str, Any] | None:
        payload = self._get(format_pmu_date(day))
        if not payload:
            return None
        if not isinstance(payload, dict):
            return None
        programme = payload.get("programme")
        return programme if isinstance(programme, dict) else None

    def participants(
        self, day: date, num_reunion: int, num_course: int
    ) -> list[dict[str, Any]]:
        suffix = f"{format_pmu_date(day)}/R{num_reunion}/C{num_course}/participants"
        payload = self._get(suffix)
        if not isinstance(payload, dict):
            return []
        participants = payload.get("participants")
        return participants if isinstance(participants, list) else []

    def performances(
        self, day: date, num_reunion: int, num_course: int
    ) -> dict[str, Any] | None:
        suffix = (
            f"{format_pmu_date(day)}/R{num_reunion}/C{num_course}"
            "/performances-detaillees/pretty"
        )
        payload = self._get(suffix)
        return payload if isinstance(payload, dict) else None
