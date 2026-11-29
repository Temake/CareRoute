from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, delete, select

from app.db import engine
from app.main import app
from app.models import AuditEvent, User

with Session(engine) as _s:
    LOADED = _s.exec(select(User)).first() is not None
pytestmark = pytest.mark.skipif(not LOADED, reason="run `python -m pipeline.load` first")

PW = "careroute2026"
NOW = datetime.now(timezone.utc).replace(tzinfo=None)


def client(username=None):
    c = TestClient(app)
    if username:
        assert c.post("/api/auth/login", json={"username": username, "password": PW}).status_code == 200
    return c


def referral(**over):
    body = {
        "patient_id": "SYN-2041-7735", "identity_confirmed": True, "receiving_facility_id": "R09-S01",
        "service_code": "general_surgery", "urgency": "urgent", "reason": "Suspected appendicitis, worsening RIF pain",
        "allergies": "Penicillin (rash)",
        "observations": [{"kind": "heart_rate", "value": 104, "measured_at": (NOW - timedelta(hours=1)).isoformat()},
                         {"kind": "temperature", "value": 38.4, "measured_at": (NOW - timedelta(hours=1)).isoformat()}],
        "investigations": [{"test_name": "CRP", "result": "86", "unit": "mg/L", "reference_range": "<5",
                            "tested_at": (NOW - timedelta(hours=2)).isoformat()}],
        "medications": [{"medication": "Paracetamol", "dose": "1 g", "route": "oral", "status": "administered",
                         "at": (NOW - timedelta(minutes=50)).isoformat()},
                        {"medication": "Morphine", "dose": "5 mg", "route": "IV", "status": "prescribed"}],
    }
    return {**body, **over}


def test_login_rejects_bad_password():
    assert TestClient(app).post("/api/auth/login", json={"username": "dr.ravenholt", "password": "nope"}).status_code == 401


def test_missing_fields_are_flagged():
    c = client("nurse.ashvale")
    r = c.post("/api/referrals", json=referral(allergies="", observations=[], identity_confirmed=False))
    assert r.status_code == 422
    fields = {e["field"] for e in r.json()["detail"]["errors"]}
    assert {"allergies", "observations", "identity_confirmed"} <= fields


def test_implausible_vitals_and_emergency_rejected():
    c = client("nurse.ashvale")
    errs = c.post("/api/referrals/check", json=referral(
        urgency="emergency", observations=[{"kind": "temperature", "value": 98.6, "measured_at": NOW.isoformat()}])).json()["errors"]
    msgs = " ".join(e["message"] for e in errs)
    assert "999" in msgs and "plausible range" in msgs


def test_end_to_end_secure_retrieval():
    created = client("nurse.ashvale").post("/api/referrals", json=referral()).json()
    code = created["code"]
    assert len(code) == 9 and "Ellison" not in code

    payload = {"code": code, "dob": "1958-03-14", "id_last4": "7735"}
    assert TestClient(app).post("/api/referrals/retrieve", json=payload).status_code == 401
    assert client("nurse.ashvale").post("/api/referrals/retrieve", json=payload).status_code == 403

    other = client("dr.larchmere").post("/api/referrals/retrieve", json=payload)
    assert other.status_code == 403 and "different facility" in other.json()["detail"]

    rx = client("dr.ravenholt")
    assert rx.post("/api/referrals/retrieve", json={**payload, "dob": "1958-03-15"}).status_code == 403
    ok = rx.post("/api/referrals/retrieve", json={**payload, "code": code.lower().replace("-", "")})
    assert ok.status_code == 200
    rec = ok.json()
    assert [m["medication"] for m in rec["medications"]["administered"]] == ["Paracetamol"]
    assert [m["medication"] for m in rec["medications"]["prescribed"]] == ["Morphine"]
    assert all(o["author"] and o["measured_at"] for o in rec["observations"])
    assert "does not replace" in rec["safety_note"]

    assert client("nurse.ashvale").post(f"/api/referrals/{created['id']}/revoke").status_code == 200
    revoked = rx.post("/api/referrals/retrieve", json=payload)
    assert revoked.status_code == 403 and "revoked" in revoked.json()["detail"]


def test_failed_attempts_are_rate_limited():
    with Session(engine) as s:
        s.exec(delete(AuditEvent).where(AuditEvent.actor == "dr.larchmere"))
        s.commit()
    c = client("dr.larchmere")
    codes = [c.post("/api/referrals/retrieve", json={"code": "ZZZZ-ZZZZ", "dob": "2000-01-01", "id_last4": "0000"}).status_code
             for _ in range(6)]
    assert codes[:5] == [404] * 5 and codes[5] == 429


def test_role_checks_on_operations():
    assert TestClient(app).get("/api/ops/summary").status_code == 401
    assert client("nurse.ashvale").post("/api/optimizer/run", json={}).status_code == 403
    assert client("admin.marbury").post("/api/facilities/R09-G01/confirm", json={}).status_code == 403
    assert client("admin.marbury").post("/api/facilities/R09-G02/confirm", json={}).status_code == 200
