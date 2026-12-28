from __future__ import annotations

import os
from dataclasses import dataclass, field

DEFAULT_BASE_URLS = (
    "https://online.turfinfo.api.pmu.fr",
    "https://offline.turfinfo.api.pmu.fr",
)
DEFAULT_API_VERSION = "61"


@dataclass(frozen=True)
class Settings:
    dsn: str
    base_urls: tuple[str, ...] = field(default=DEFAULT_BASE_URLS)
    api_version: str = DEFAULT_API_VERSION
    timeout: float = 20.0
    retries: int = 3
    min_interval: float = 0.25

    @classmethod
    def from_env(
        cls,
        environ: dict[str, str] | None = None,
        dsn: str | None = None,
        api_version: str | None = None,
    ) -> Settings:
        env = os.environ if environ is None else environ
        resolved_dsn = dsn or env.get("HIPPO_DSN") or env.get("DATABASE_URL")
        if not resolved_dsn:
            raise RuntimeError("HIPPO_DSN ou DATABASE_URL doit etre defini")
        raw_urls = env.get("HIPPO_BASE_URLS")
        base_urls = (
            tuple(url.strip() for url in raw_urls.split(",") if url.strip())
            if raw_urls
            else DEFAULT_BASE_URLS
        )
        return cls(
            dsn=resolved_dsn,
            base_urls=base_urls,
            api_version=api_version or env.get("HIPPO_API_VERSION", DEFAULT_API_VERSION),
            timeout=float(env.get("HIPPO_TIMEOUT", "20")),
            retries=int(env.get("HIPPO_RETRIES", "3")),
            min_interval=float(env.get("HIPPO_MIN_INTERVAL", "0.25")),
        )
