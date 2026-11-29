import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.db import engine
from app.main import app
from app.models import Facility

with Session(engine) as _s:
    LOADED = _s.exec(select(Facility)).first() is not None

pytestmark = pytest.mark.skipif(not LOADED, reason="run `python -m pipeline.load` first")
client = TestClient(app)


def test_findings_and_regions_are_labelled():
    f = client.get("/api/findings").json()
    assert len(f["data"]) == 5 and "Simulated" in f["label"]
    r = client.get("/api/regions/9").json()["data"]
    assert r["region"]["region_name"] == "United Kingdom Region 09"
    assert len(r["pressure"]) == 7 and "icu_occupancy" in r["trends"]


def test_planted_risk_cases():
    res = client.post("/api/match", json={"service": "maternity", "x_km": 37, "y_km": 14}).json()["data"]
    assert "R09-P04" not in [r["facility"]["id"] for r in res["results"]]
    assert any(e["facility"]["id"] == "R09-P04" for e in res["excluded"])

    res = client.post("/api/match", json={"service": "lab_tests", "x_km": 27, "y_km": 26}).json()["data"]
    stale = [r for r in res["results"] if r["facility"]["id"] == "R09-G05"][0]
    assert stale["freshness"]["state"] == "unverified"


def test_bad_rows_quarantined():
    dq = client.get("/api/data-quality").json()
    reasons = " ".join(q["reason"] for q in dq["quarantined"])
    for expected in ("negative quantity", "unknown facility_id", "invalid expiry_date", "unknown item_code",
                     "duplicate key", "missing coordinates", "unknown service_code", "implausible capacity"):
        assert expected in reasons


def test_unknown_service_rejected():
    assert client.post("/api/match", json={"service": "x", "x_km": 1, "y_km": 1}).status_code == 422
