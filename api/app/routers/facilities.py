from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, func, select

from ..catalog import ITEMS, LOCATIONS, SERVICES, TIERS
from ..config import DATA_LABELS, DEMO_SYSTEM_ID, NEAR_EXPIRY_DAYS
from ..db import get_session
from ..models import LoadRun, QuarantinedRow
from ..repo import facility_views
from ..services.matching import freshness, match

router = APIRouter(prefix="/api", tags=["facilities"])


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def labelled(data, **extra):
    return {"data": data, "label": DATA_LABELS["demo"], **extra}


@router.get("/catalog")
def catalog():
    return {
        "services": [{"code": k, **v} for k, v in SERVICES.items()],
        "items": [{"code": k, **v} for k, v in ITEMS.items()],
        "tiers": TIERS,
        "locations": LOCATIONS,
        "demo_system_id": DEMO_SYSTEM_ID,
    }


class MatchRequest(BaseModel):
    service: str
    x_km: float = Field(ge=-10, le=60)
    y_km: float = Field(ge=-10, le=50)


@router.post("/match")
def match_facilities(req: MatchRequest, s: Session = Depends(get_session)):
    try:
        return labelled(match(req.service, req.x_km, req.y_km, facility_views(s), utcnow()))
    except ValueError as e:
        raise HTTPException(422, str(e))


def summarise(f, now):
    today = now.date()
    stock = []
    for r in f.inventory:
        days_left = (r["expiry_date"] - today).days if r["expiry_date"] else None
        expired = days_left is not None and days_left < 0
        qty = 0 if expired else r["quantity"]
        stock.append({
            **r, "item_name": ITEMS[r["item_code"]]["name"], "days_to_expiry": days_left,
            "status": "expired" if expired else "out" if qty == 0 else "low" if qty <= r["reorder_threshold"] else "ok",
            "near_expiry": days_left is not None and 0 <= days_left <= NEAR_EXPIRY_DAYS,
        })
    return {
        "id": f.id, "name": f.name, "tier": f.tier, "tier_label": TIERS[f.tier], "x_km": f.x_km, "y_km": f.y_km,
        "operating_status": f.operating_status, "contact": f.contact,
        "freshness": freshness(f.updated_at, f.verified, now), "capacity": f.capacity,
        "services": [{**v, "name": SERVICES[k]["name"]} for k, v in sorted(f.services.items())],
        "stock": sorted(stock, key=lambda r: r["item_code"]),
        "alerts": {
            "low": sum(r["status"] in ("low", "out") for r in stock),
            "near_expiry": sum(r["near_expiry"] for r in stock),
            "stale": freshness(f.updated_at, f.verified, now)["state"] == "unverified",
        },
    }


@router.get("/facilities")
def facilities(s: Session = Depends(get_session)):
    now = utcnow()
    return labelled([summarise(f, now) for f in facility_views(s)], system_id=DEMO_SYSTEM_ID)


@router.get("/facilities/{facility_id}")
def facility(facility_id: str, s: Session = Depends(get_session)):
    now = utcnow()
    for f in facility_views(s):
        if f.id == facility_id:
            return labelled(summarise(f, now))
    raise HTTPException(404, "Facility not found")


@router.get("/data-quality")
def data_quality(s: Session = Depends(get_session)):
    runs = [r.model_dump() for r in s.exec(select(LoadRun).order_by(LoadRun.layer, LoadRun.source_file))]
    quarantined = [r.model_dump() for r in s.exec(select(QuarantinedRow).order_by(QuarantinedRow.source_file, QuarantinedRow.row_number))]
    return {"runs": runs, "quarantined": quarantined,
            "total_quarantined": s.exec(select(func.count()).select_from(QuarantinedRow)).one()}
