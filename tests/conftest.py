from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path
from typing import Any, Iterator

import pytest

from hippo import db

FIXTURES = Path(__file__).parent / "fixtures"


def load(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def programme_payload() -> dict[str, Any]:
    return load("programme.json")["programme"]


@pytest.fixture(scope="session")
def participants_payload() -> dict[str, Any]:
    return load("participants.json")


@pytest.fixture(scope="session")
def performances_payload() -> dict[str, Any]:
    return load("performances.json")


@pytest.fixture(scope="session")
def dsn() -> Iterator[str]:
    env = os.environ.get("HIPPO_TEST_DSN")
    if env:
        yield env
        return
    pgserver = pytest.importorskip(
        "pgserver", reason="aucune base PostgreSQL de test disponible"
    )
    server = pgserver.get_server(tempfile.mkdtemp(prefix="hippo-pg-"))
    yield server.get_uri()


@pytest.fixture
def conn(dsn: str) -> Iterator[db.Connection]:
    connection = db.connect(dsn)
    connection.execute("drop schema public cascade")
    connection.execute("create schema public")
    connection.commit()
    db.init_db(connection)
    yield connection
    connection.close()
