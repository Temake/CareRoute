from dataclasses import dataclass, field
from datetime import date, datetime
from math import hypot

from ..catalog import EMERGENCY_MESSAGE, ITEMS, SERVICES, TIERS
from ..config import FRESH_HOURS, STALE_HOURS

WEIGHTS = {"capacity": 0.30, "supply": 0.25, "distance": 0.30, "freshness": 0.15}
FRESHNESS_SCORE = {"recent": 1.0, "ageing": 0.6, "unverified": 0.2}
DISTANCE_CAP_KM = 40


@dataclass
class FacilityView:
    id: str
    name: str
    tier: str
    x_km: float
    y_km: float
    operating_status: str
    contact: str
    verified: bool
    updated_at: datetime
    services: dict = field(default_factory=dict)
    capacity: dict | None = None
    inventory: list = field(default_factory=list)
    storage_types: tuple = ()


def freshness(updated_at: datetime, verified: bool, now: datetime) -> dict:
    hours = (now - updated_at).total_seconds() / 3600
    state = "unverified" if not verified or hours > STALE_HOURS else "recent" if hours <= FRESH_HOURS else "ageing"
    return {"state": state, "hours_ago": round(hours, 1), "updated_at": updated_at.isoformat(), "verified": verified}


def item_status(rows: list, today: date) -> tuple[str, int]:
    usable = sum(r["quantity"] for r in rows if not r["expiry_date"] or r["expiry_date"] >= today)
    threshold = max((r["reorder_threshold"] for r in rows), default=0)
    if usable <= 0:
        return "out", 0
    return ("low" if usable <= threshold else "ok"), usable


def exclusion_reason(f: FacilityView, svc: dict) -> str | None:
    if f.operating_status == "closed":
        return "Facility closed"
    if not svc["available"]:
        return "Service not currently available"
    if svc["suspended"]:
        return f"Service suspended: {svc['suspended_reason'] or 'no reason given'}"
    missing = [k for k, label in (("staff_ready", "staff"), ("equipment_ready", "equipment")) if not svc[k]]
    if missing:
        return f"Not ready: {' and '.join(missing)} not confirmed"
    return None


def score_facility(f: FacilityView, service_code: str, x: float, y: float, now: datetime) -> dict:
    fresh = freshness(f.updated_at, f.verified, now)
    stale = fresh["state"] == "unverified"
    reasons, warnings = [], []

    cap = f.capacity
    if not cap or stale:
        cap_score, cap_detail = 0.5, "Capacity unknown — data not recently confirmed"
        warnings.append(cap_detail)
    else:
        ratio = cap["capacity_available"] / cap["capacity_total"] if cap["capacity_total"] else 0
        cap_score = min(ratio / 0.15, 1.0)
        cap_detail = f"{cap['capacity_available']} of {cap['capacity_total']} {cap['capacity_unit']} reported free"
        (reasons if cap_score >= 0.5 else warnings).append(cap_detail)

    needed = SERVICES[service_code]["items"]
    if needed:
        by_item = {}
        for r in f.inventory:
            by_item.setdefault(r["item_code"], []).append(r)
        statuses = {code: item_status(by_item.get(code, []), now.date())[0] for code in needed}
        sup_score = sum({"ok": 1.0, "low": 0.5, "out": 0.0}[s] for s in statuses.values()) / len(statuses)
        ok = [ITEMS[c]["name"] for c, s in statuses.items() if s == "ok"]
        short = [f"{ITEMS[c]['name']} ({s})" for c, s in statuses.items() if s != "ok"]
        sup_detail = (f"In stock: {', '.join(ok)}. " if ok else "") + (f"Shortage: {', '.join(short)}" if short else "")
        if ok:
            reasons.append(f"Essential supplies in stock: {', '.join(ok)}")
        if short:
            warnings.append(f"Supply shortage: {', '.join(short)} — confirm before travelling")
    else:
        sup_score, sup_detail = 1.0, "No tracked supplies required"

    dist = hypot(f.x_km - x, f.y_km - y)
    dist_score = max(0.0, 1 - dist / DISTANCE_CAP_KM)
    reasons.append(f"{dist:.1f} km away")

    fr_score = FRESHNESS_SCORE[fresh["state"]]
    if stale:
        warnings.append(f"Information unverified — last updated {fresh['hours_ago'] / 24:.1f} days ago")
    else:
        reasons.append(f"Status confirmed {fresh['hours_ago']:.0f}h ago")

    components = {
        "capacity": {"score": round(cap_score, 3), "weight": WEIGHTS["capacity"], "detail": cap_detail},
        "supply": {"score": round(sup_score, 3), "weight": WEIGHTS["supply"], "detail": sup_detail.strip()},
        "distance": {"score": round(dist_score, 3), "weight": WEIGHTS["distance"], "detail": f"{dist:.1f} km"},
        "freshness": {"score": fr_score, "weight": WEIGHTS["freshness"], "detail": fresh["state"]},
    }
    total = sum(c["score"] * c["weight"] for c in components.values())
    return {
        "facility": {"id": f.id, "name": f.name, "tier": f.tier, "tier_label": TIERS[f.tier], "x_km": f.x_km,
                     "y_km": f.y_km, "contact": f.contact},
        "score": round(total * 100, 1),
        "distance_km": round(dist, 1),
        "components": components,
        "reasons": reasons,
        "warnings": warnings,
        "freshness": fresh,
        "capacity": cap,
        "confirm": f"Call {f.contact} to confirm availability before travelling.",
    }


def match(service_code: str, x: float, y: float, facilities: list[FacilityView], now: datetime) -> dict:
    if service_code not in SERVICES:
        raise ValueError(f"unknown service {service_code}")
    svc_meta = SERVICES[service_code]
    base = {"service": {"code": service_code, "name": svc_meta["name"]}, "origin": {"x_km": x, "y_km": y},
            "weights": WEIGHTS}
    if svc_meta["emergency"]:
        return {**base, "emergency": True, "message": EMERGENCY_MESSAGE, "results": [], "excluded": []}

    results, excluded = [], []
    for f in facilities:
        svc = f.services.get(service_code)
        if not svc:
            continue
        reason = exclusion_reason(f, svc)
        if reason:
            excluded.append({"facility": {"id": f.id, "name": f.name, "tier_label": TIERS[f.tier]}, "reason": reason})
        else:
            results.append(score_facility(f, service_code, x, y, now))

    results.sort(key=lambda r: (r["freshness"]["state"] == "unverified", -r["score"]))
    for i, r in enumerate(results, 1):
        r["rank"] = i

    message = None
    if not results:
        message = ("No facility currently reports this service as available and ready. Contact NHS 111 or your GP "
                   "for advice; do not travel to a facility without confirming first.")
    elif all(r["freshness"]["state"] == "unverified" for r in results):
        message = "All matching facilities have unverified information. Confirm by phone before travelling."
    return {**base, "emergency": False, "message": message, "results": results, "excluded": excluded}
