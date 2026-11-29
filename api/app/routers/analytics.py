from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from ..config import DATA_LABELS
from ..db import get_session
from ..models import (Finding, PressureScore, Recovery, Region, RegionalIntelligence, RegionalMetric,
                      ResourceAllocation)

router = APIRouter(prefix="/api", tags=["analytics"])

TREND_METRICS = ["icu_occupancy", "ed_4h_pct", "elective_wait_median", "vacancy_rate", "burnout_rate"]
SOURCE = "analytics/outputs (CareRoute analytics notebooks 01–06)"


def labelled(data):
    return {"data": data, "label": DATA_LABELS["analytics"], "source": SOURCE}


@router.get("/findings")
def findings(s: Session = Depends(get_session)):
    return labelled([f.model_dump() for f in s.exec(select(Finding).order_by(Finding.id))])


@router.get("/regions")
def regions(country: str | None = None, segment: str | None = None, limit: int = Query(212, le=212),
            s: Session = Depends(get_session)):
    q = select(RegionalIntelligence).order_by(RegionalIntelligence.pressure_rank)
    if country:
        q = q.where(RegionalIntelligence.country_name == country)
    if segment:
        q = q.where(RegionalIntelligence.strategic_segment == segment)
    rows = [r.model_dump() for r in s.exec(q.limit(limit))]
    return {**labelled(rows), "year": 2024, "n": len(rows)}


@router.get("/regions/{system_id}")
def region(system_id: int, s: Session = Depends(get_session)):
    reg = s.get(Region, system_id)
    intel = s.get(RegionalIntelligence, system_id)
    if not reg or not intel:
        raise HTTPException(404, "Region not found")
    pressure = s.exec(select(PressureScore).where(PressureScore.system_id == system_id).order_by(PressureScore.year)).all()
    recovery = s.exec(select(Recovery).where(Recovery.system_id == system_id)).all()
    metrics = s.exec(select(RegionalMetric).where(RegionalMetric.system_id == system_id,
                                                  RegionalMetric.metric.in_(TREND_METRICS))
                     .order_by(RegionalMetric.year, RegionalMetric.quarter)).all()
    trends = {}
    for m in metrics:
        trends.setdefault(m.metric, {"unit": m.unit, "points": []})["points"].append(
            {"period": f"{m.year} Q{m.quarter}" if m.quarter else str(m.year), "value": m.value})
    alloc = s.get(ResourceAllocation, system_id)
    return labelled({
        "region": reg.model_dump(),
        "intelligence": intel.model_dump(),
        "pressure": [p.model_dump() for p in pressure],
        "recovery": [r.model_dump() for r in recovery],
        "trends": trends,
        "allocation": alloc.model_dump() if alloc else None,
    })


@router.get("/countries")
def countries(s: Session = Depends(get_session)):
    rows = s.exec(select(RegionalIntelligence)).all()
    agg = {}
    for r in rows:
        a = agg.setdefault(r.country_name, {"country": r.country_name, "regions": 0, "pressure_sum": 0.0, "priority": 0})
        a["regions"] += 1
        a["pressure_sum"] += r.pressure_index
        a["priority"] += r.strategic_segment == "Priority Intervention"
    out = [{"country": a["country"], "regions": a["regions"], "mean_pressure": round(a["pressure_sum"] / a["regions"], 2),
            "priority_regions": a["priority"]} for a in agg.values()]
    out.sort(key=lambda a: -a["mean_pressure"])
    return {**labelled(out), "aggregation": "Unweighted mean of regional 2024 pressure index (country-first)"}
