from datetime import date, datetime, timedelta

from app.services.matching import FacilityView, match

NOW = datetime(2026, 11, 29, 12, 0)


def svc(**kw):
    return {"available": True, "staff_ready": True, "equipment_ready": True, "suspended": False,
            "suspended_reason": None, **kw}


def fac(fid, x=0.0, hours=2, verified=True, status="open", service=None, free=20, stock=50):
    return FacilityView(
        id=fid, name=fid, tier="general", x_km=x, y_km=0.0, operating_status=status, contact="0300",
        verified=verified, updated_at=NOW - timedelta(hours=hours),
        services={"diabetes_care": service or svc()},
        capacity={"capacity_unit": "beds", "capacity_total": 100, "capacity_available": free},
        inventory=[
            {"item_code": "insulin", "quantity": stock, "reorder_threshold": 10, "expiry_date": date(2027, 6, 1)},
            {"item_code": "test_kits", "quantity": 40, "reorder_threshold": 10, "expiry_date": None},
        ],
    )


def ids(res):
    return [r["facility"]["id"] for r in res["results"]]


def test_emergency_is_never_ranked():
    res = match("emergency", 0, 0, [fac("A")], NOW)
    assert res["emergency"] and res["results"] == [] and "999" in res["message"]


def test_unavailable_or_unready_facilities_are_excluded_with_reason():
    facilities = [
        fac("closed", status="closed"),
        fac("suspended", service=svc(suspended=True, suspended_reason="Staff shortage")),
        fac("no_staff", service=svc(staff_ready=False)),
        fac("no_equipment", service=svc(equipment_ready=False)),
        fac("ok"),
    ]
    res = match("diabetes_care", 0, 0, facilities, NOW)
    assert ids(res) == ["ok"]
    reasons = {e["facility"]["id"]: e["reason"] for e in res["excluded"]}
    assert reasons["closed"] == "Facility closed"
    assert "Staff shortage" in reasons["suspended"]
    assert "staff" in reasons["no_staff"] and "equipment" in reasons["no_equipment"]


def test_stale_facility_is_labelled_unverified_and_ranked_last():
    res = match("diabetes_care", 0, 0, [fac("stale_close", x=0.5, hours=120), fac("fresh_far", x=15)], NOW)
    assert ids(res) == ["fresh_far", "stale_close"]
    stale = res["results"][1]
    assert stale["freshness"]["state"] == "unverified"
    assert any("unverified" in w.lower() for w in stale["warnings"])


def test_closest_is_not_automatically_best():
    res = match("diabetes_care", 0, 0, [fac("near_no_stock", x=1, stock=0, free=0), fac("further_ready", x=8)], NOW)
    assert ids(res)[0] == "further_ready"


def test_expired_stock_counts_as_out():
    f = fac("A")
    f.inventory[0]["expiry_date"] = NOW.date() - timedelta(days=1)
    res = match("diabetes_care", 0, 0, [f], NOW)
    assert res["results"][0]["components"]["supply"]["score"] == 0.5
    assert any("Insulin" in w for w in res["results"][0]["warnings"])


def test_no_match_gives_safe_next_step():
    res = match("diabetes_care", 0, 0, [fac("closed", status="closed")], NOW)
    assert res["results"] == [] and "confirm" in res["message"].lower()
