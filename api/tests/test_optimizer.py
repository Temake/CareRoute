from datetime import date, datetime, timedelta

from app.services.matching import FacilityView
from app.services.optimizer import Assumptions, compare, propose

NOW = datetime(2026, 11, 29, 12, 0)
A = Assumptions()


def inv(code, qty, daily=2.0, threshold=14, target=42, expiry_days=200, batch=None):
    return {"item_code": code, "quantity": qty, "unit": "u", "avg_daily_use": daily, "reorder_threshold": threshold,
            "target_level": target, "batch": batch or f"{code}-{qty}", "expiry_date": NOW.date() + timedelta(days=expiry_days)}


def fac(fid, x, items, storage=("ambient", "cold_chain"), hours=2, status="open"):
    return FacilityView(id=fid, name=fid, tier="general", x_km=x, y_km=0, operating_status=status, contact="",
                        verified=True, updated_at=NOW - timedelta(hours=hours), inventory=items, storage_types=storage)


def test_transfers_surplus_to_shortage_within_limits():
    r = propose([fac("donor", 0, [inv("iv_fluids", 200)]), fac("needy", 5, [inv("iv_fluids", 3)])], NOW, A)
    p = r["proposals"][0]
    assert (p["from_facility_id"], p["to_facility_id"]) == ("donor", "needy")
    assert p["quantity"] == 39
    assert 200 - p["quantity"] >= 14 + 2 * A.lead_time_days


def test_storage_incompatible_recipient_is_unmet_not_transferred():
    r = propose([fac("donor", 0, [inv("vaccines", 300)]), fac("no_cold", 3, [inv("vaccines", 0)], storage=("ambient",))], NOW, A)
    assert r["proposals"] == []
    assert "cold chain" in r["unmet"][0]["reason"]


def test_near_expiry_donor_preferred_and_quantity_capped_to_usable_before_expiry():
    items_far = [inv("vaccines", 300)]
    items_expiring = [inv("vaccines", 100, expiry_days=10)]
    r = propose([fac("fresh", 2, items_far), fac("expiring", 8, items_expiring), fac("needy", 0, [inv("vaccines", 0, daily=2)])], NOW, A)
    first = r["proposals"][0]
    assert first["from_facility_id"] == "expiring" and first["near_expiry"]
    assert first["quantity"] <= 2 * 9


def test_stale_and_distant_donors_excluded():
    r = propose([fac("stale", 1, [inv("oxygen", 300)], hours=200), fac("far", 60, [inv("oxygen", 300)]),
                 fac("needy", 0, [inv("oxygen", 0)])], NOW, A)
    assert r["proposals"] == []
    assert any(s["facility_id"] == "stale" for s in r["skipped"])


def test_scenario_reduces_stockouts_and_waste():
    facilities = [fac("expiring", 0, [inv("vaccines", 120, expiry_days=12)]), fac("needy", 4, [inv("vaccines", 0)])]
    r = propose(facilities, NOW, A)
    base = compare(facilities, r["proposals"], NOW, A)["scenarios"]["base"]
    assert base["stockout_days"]["scenario"] < base["stockout_days"]["baseline"]
    assert base["items"][0]["waste_avoided"] > 0
