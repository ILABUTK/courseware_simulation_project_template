"""The API answers the requests the web app sends."""

from __future__ import annotations

from fastapi.testclient import TestClient

from simproject.api import app

client = TestClient(app)


def test_health() -> None:
    assert client.get("/api/health").json() == {"status": "ok"}


def test_scenarios_are_listed() -> None:
    body = client.get("/api/scenarios").json()
    assert "baseline" in body
    assert body["baseline"]["servers"] >= 1


def test_run_returns_results_and_a_trace() -> None:
    body = client.post("/api/run", json={"params": {"horizon": 120}, "seed": 2}).json()
    assert body["trace"]["schema"] == "simdes-trace/1"
    assert body["trace"]["stations"][0]["id"] == "service"
    assert body["results"]["served"] >= 0


def test_replications_give_a_confidence_interval() -> None:
    request = {"replications": 5, "params": {"horizon": 300}}
    body = client.post("/api/replications", json=request).json()
    ci = body["mean_wait"]
    assert ci["low"] <= ci["mean"] <= ci["high"]
    assert len(body["runs"]) == 5


def test_invalid_input_is_rejected() -> None:
    response = client.post("/api/run", json={"params": {"servers": 0}})
    assert response.status_code == 422
