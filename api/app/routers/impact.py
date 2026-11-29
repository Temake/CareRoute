from datetime import datetime, timezone
from math import hypot

from fastapi import APIRouter, Depends
from sqlmodel import Session, func, select

from ..catalog import LOCATIONS, SERVICES
from ..config import DATA_LABELS
from ..db import get_session
from ..models import QuarantinedRow
from ..repo import facility_views
from ..services.matching import exclusion_reason, freshness, match
from ..services.optimizer import Assumptions, compare, propose

router = APIRouter(prefix="/api", tags=["impact"])


@router.get("/impact")
def impact(s: Session = Depends(get_session)):
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    views = facility_views(s)
    searches = matched = nearest_unsuitable = 0
    for code, meta in SERVICES.items():
        if meta["emergency"]:
            continue
        for loc in LOCATIONS:
            searches += 1
            res = match(code, loc["x_km"], loc["y_km"], views, now)
            matched += any(r["freshness"]["state"] != "unverified" for r in res["results"])
            listed = [f for f in views if code in f.services]
            if listed:
                near = min(listed, key=lambda f: hypot(f.x_km - loc["x_km"], f.y_km - loc["y_km"]))
                stale = freshness(near.updated_at, near.verified, now)["state"] == "unverified"
                nearest_unsuitable += bool(exclusion_reason(near, near.services[code]) or stale)

    a = Assumptions()
    proposals = propose(views, now, a)["proposals"]
    base = compare(views, proposals, now, a)["scenarios"]["base"]
    return {
        "label": DATA_LABELS["demo"],
        "note": "Prototype test results and projected scenario estimates on synthetic data for fictional UK Region 09 — not observed outcomes.",
        "matching": {"searches": searches, "matched": matched, "match_rate": round(100 * matched / searches, 1),
                     "nearest_unsuitable": nearest_unsuitable},
        "supply": {
            "transfers": len(proposals),
            "stockout_days": base["stockout_days"],
            "waste_avoided": [{"item": i["item_name"], "unit": i["unit"], "units": i["waste_avoided"]} for i in base["items"] if i["waste_avoided"] > 0],
            "shortfall_avoided": [{"item": i["item_name"], "unit": i["unit"], "units": i["shortfall_avoided"]} for i in base["items"] if i["shortfall_avoided"] > 0],
            "horizon_days": a.horizon_days,
        },
        "data_quality": {"quarantined": s.exec(select(func.count()).select_from(QuarantinedRow)).one()},
    }
