from __future__ import annotations

from datetime import date

import httpx
import pytest

from hippo.pmu import PmuClient, PmuError

BASE = "https://example.test"


def make_client(handler, base_urls=(BASE,), retries=2) -> PmuClient:
    return PmuClient(
        base_urls=tuple(base_urls),
        api_version="61",
        retries=retries,
        min_interval=0.0,
        http_client=httpx.Client(transport=httpx.MockTransport(handler)),
    )


def test_programme_builds_expected_url() -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, json={"programme": {"reunions": []}})

    with make_client(handler) as client:
        payload = client.programme(date(2026, 6, 2))

    assert payload == {"reunions": []}
    assert seen == [f"{BASE}/rest/client/61/programme/02062026"]


def test_participants_url_and_payload() -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, json={"participants": [{"numPmu": 1}]})

    with make_client(handler) as client:
        partants = client.participants(date(2026, 6, 2), 3, 5)

    assert partants == [{"numPmu": 1}]
    assert seen == [f"{BASE}/rest/client/61/programme/02062026/R3/C5/participants"]


def test_performances_url() -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, json={"participants": []})

    with make_client(handler) as client:
        client.performances(date(2026, 6, 2), 1, 2)

    assert seen == [
        f"{BASE}/rest/client/61/programme/02062026/R1/C2/performances-detaillees/pretty"
    ]


def test_empty_body_means_no_data() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"")

    with make_client(handler) as client:
        assert client.programme(date(2026, 12, 31)) is None


def test_404_means_no_data() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404)

    with make_client(handler) as client:
        assert client.programme(date(2026, 12, 31)) is None
        assert client.participants(date(2026, 12, 31), 1, 1) == []


def test_retries_then_succeeds() -> None:
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(503)
        return httpx.Response(200, json={"programme": {"reunions": [1]}})

    with make_client(handler, retries=3) as client:
        assert client.programme(date(2026, 6, 2)) == {"reunions": [1]}
    assert calls["n"] == 2


def test_falls_back_to_second_mirror() -> None:
    hosts: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        hosts.append(request.url.host)
        if request.url.host == "primary.test":
            raise httpx.ConnectError("injoignable", request=request)
        return httpx.Response(200, json={"programme": {"reunions": ["mirror"]}})

    with make_client(handler, base_urls=("https://primary.test", "https://mirror.test")) as client:
        assert client.programme(date(2026, 6, 2)) == {"reunions": ["mirror"]}
    assert "mirror.test" in hosts


def test_raises_when_all_attempts_fail() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    with make_client(handler, retries=2) as client:
        with pytest.raises(PmuError):
            client.programme(date(2026, 6, 2))


def test_non_json_payload_is_retried_then_raises() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"<html>maintenance</html>")

    with make_client(handler, retries=2) as client:
        with pytest.raises(PmuError):
            client.programme(date(2026, 6, 2))
