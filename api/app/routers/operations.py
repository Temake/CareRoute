import csv
import io
import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..auth import STAFF, require
from ..config import DATA_LABELS
from ..db import get_session
from ..models import User, AuditEvent, CapacitySnapshot, Facility, FacilityService, InventoryItem, TransferProposal
from ..repo import facility_views
from ..services.optimizer import Assumptions, compare, propose
from .facilities import summarise

router = APIRouter(prefix="/api", tags=["operations"])


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def audit(s: Session, user: User, action: str, entity: str, entity_id, detail: dict):
    s.add(AuditEvent(at=utcnow(), actor=user.username, role=user.role, action=action, entity=entity, entity_id=str(entity_id),
                     detail=json.dumps(detail, default=str)))


EDITORS = ("facility_admin", "planner")


def can_edit(user: User, facility_id: str):
    if user.role == "facility_admin" and user.facility_id != facility_id:
        raise HTTPException(403, "Facility administrators can only update their own facility")


@router.get("/ops/summary")
def ops_summary(user: User = Depends(require(*STAFF)), s: Session = Depends(get_session)):
    now = utcnow()
    facilities = [summarise(f, now) for f in facility_views(s)]
    stock = [{**r, "facility_id": f["id"], "facility": f["name"]} for f in facilities for r in f["stock"]]
    open_caps = [f["capacity"] for f in facilities if f["capacity"] and f["operating_status"] != "closed"]
    beds = [c for c in open_caps if c["capacity_unit"] == "beds"]
    return {
        "label": DATA_LABELS["demo"],
        "as_of": now.isoformat(),
        "kpis": {
            "facilities": len(facilities),
            "closed": sum(f["operating_status"] == "closed" for f in facilities),
            "unverified": sum(f["alerts"]["stale"] for f in facilities),
            "stockouts": sum(r["status"] in ("out", "expired") for r in stock),
            "low_stock": sum(r["status"] == "low" for r in stock),
            "near_expiry": sum(r["near_expiry"] for r in stock),
            "bed_occupancy_pct": round(100 * (1 - sum(c["capacity_available"] for c in beds) / sum(c["capacity_total"] for c in beds)), 1) if beds else None,
        },
        "facilities": facilities,
        "stock_alerts": sorted([r for r in stock if r["status"] != "ok" or r["near_expiry"]],
                               key=lambda r: ({"expired": 0, "out": 1, "low": 2, "ok": 3}[r["status"]], r["days_to_expiry"] or 9999)),
    }


@router.get("/ops/export.csv")
def ops_export(user: User = Depends(require(*STAFF)), s: Session = Depends(get_session)):
    now = utcnow()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([f"# {DATA_LABELS['demo']} Exported {now.isoformat()}Z"])
    w.writerow(["facility_id", "facility", "tier", "freshness", "hours_since_update", "item", "quantity", "unit",
                "reorder_threshold", "target_level", "status", "expiry_date", "days_to_expiry", "near_expiry"])
    for f in (summarise(v, now) for v in facility_views(s)):
        for r in f["stock"]:
            w.writerow([f["id"], f["name"], f["tier_label"], f["freshness"]["state"], f["freshness"]["hours_ago"],
                        r["item_name"], r["quantity"], r["unit"], r["reorder_threshold"], r["target_level"], r["status"],
                        r["expiry_date"] or "", r["days_to_expiry"] if r["days_to_expiry"] is not None else "", r["near_expiry"]])
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=careroute_operations_summary.csv"})


class ConfirmStatus(BaseModel):
    capacity_available: int | None = Field(default=None, ge=0)


@router.post("/facilities/{facility_id}/confirm")
def confirm_status(facility_id: str, body: ConfirmStatus, user: User = Depends(require(*EDITORS)),
                   s: Session = Depends(get_session)):
    can_edit(user, facility_id)
    f = s.get(Facility, facility_id)
    if not f:
        raise HTTPException(404, "Facility not found")
    now = utcnow()
    last = s.exec(select(CapacitySnapshot).where(CapacitySnapshot.facility_id == facility_id)
                  .order_by(CapacitySnapshot.reported_at.desc())).first()
    if body.capacity_available is not None:
        if not last or body.capacity_available > last.capacity_total:
            raise HTTPException(422, "Available capacity cannot exceed total capacity")
        s.add(CapacitySnapshot(facility_id=facility_id, capacity_unit=last.capacity_unit, capacity_total=last.capacity_total,
                               capacity_available=body.capacity_available, reported_at=now, reported_by=user.username))
    before = {"updated_at": f.updated_at, "verified": f.verified, "capacity_available": last.capacity_available if last else None}
    f.updated_at, f.verified = now, True
    for svc in s.exec(select(FacilityService).where(FacilityService.facility_id == facility_id)):
        svc.updated_at = now
    audit(s, user, "confirm_status", "facility", facility_id,
          {"before": before, "after": {"updated_at": now, "verified": True, "capacity_available": body.capacity_available}})
    s.commit()
    return {"ok": True, "updated_at": now.isoformat()}


class StockUpdate(BaseModel):
    quantity: int = Field(ge=0)


@router.patch("/inventory/{item_id}")
def update_stock(item_id: int, body: StockUpdate, user: User = Depends(require(*EDITORS)),
                 s: Session = Depends(get_session)):
    item = s.get(InventoryItem, item_id)
    if not item:
        raise HTTPException(404, "Inventory record not found")
    can_edit(user, item.facility_id)
    before = item.quantity
    item.quantity, item.updated_at = body.quantity, utcnow()
    audit(s, user, "update_stock", "inventory", item_id,
          {"facility_id": item.facility_id, "item_code": item.item_code, "before": before, "after": body.quantity})
    s.commit()
    return {"ok": True}


@router.get("/audit")
def audit_log(limit: int = 50, user: User = Depends(require(*STAFF)), s: Session = Depends(get_session)):
    rows = s.exec(select(AuditEvent).order_by(AuditEvent.at.desc()).limit(min(limit, 200))).all()
    return [{**r.model_dump(), "detail": json.loads(r.detail)} for r in rows]


class RunRequest(BaseModel):
    lead_time_days: int = Field(7, ge=1, le=60)
    max_km: float = Field(25, ge=1, le=80)
    horizon_days: int = Field(30, ge=7, le=90)


def _proposal_out(p: TransferProposal, names: dict) -> dict:
    from ..catalog import ITEMS
    return {**p.model_dump(), "item_name": ITEMS[p.item_code]["name"], "unit": ITEMS[p.item_code]["unit"],
            "from_facility": names.get(p.from_facility_id), "to_facility": names.get(p.to_facility_id)}


@router.post("/optimizer/run")
def run_optimizer(body: RunRequest, user: User = Depends(require("planner")), s: Session = Depends(get_session)):
    now = utcnow()
    a = Assumptions(lead_time_days=body.lead_time_days, max_km=body.max_km, horizon_days=body.horizon_days)
    views = facility_views(s)
    result = propose(views, now, a)
    for old in s.exec(select(TransferProposal).where(TransferProposal.status == "pending")):
        old.status, old.decided_at, old.decision_note = "superseded", now, "Replaced by a newer optimizer run"
    run_id = uuid.uuid4().hex[:8]
    for p in result["proposals"]:
        s.add(TransferProposal(run_id=run_id, item_code=p["item_code"], from_facility_id=p["from_facility_id"],
                               to_facility_id=p["to_facility_id"], quantity=p["quantity"], batch=p["batch"],
                               expiry_date=p["expiry_date"], distance_km=p["distance_km"],
                               transport_hours=p["transport_hours"], rationale=p["rationale"], created_at=now))
    audit(s, user, "optimizer_run", "optimizer", run_id,
          {"assumptions": result["assumptions"], "proposals": len(result["proposals"]), "unmet": len(result["unmet"])})
    s.commit()
    return {**latest(user, s), "unmet": result["unmet"], "skipped": result["skipped"]}


@router.get("/optimizer")
def latest(user: User = Depends(require(*STAFF)), s: Session = Depends(get_session)):
    now = utcnow()
    last = s.exec(select(TransferProposal).order_by(TransferProposal.created_at.desc())).first()
    if not last:
        return {"run_id": None, "proposals": [], "comparison": None, "label": DATA_LABELS["demo"]}
    rows = s.exec(select(TransferProposal).where(TransferProposal.run_id == last.run_id).order_by(TransferProposal.id)).all()
    views = facility_views(s)
    names = {v.id: v.name for v in views}
    run_audit = s.exec(select(AuditEvent).where(AuditEvent.entity_id == last.run_id)).first()
    params = json.loads(run_audit.detail)["assumptions"] if run_audit else {}
    a = Assumptions(**params) if params else Assumptions()
    active = [r.model_dump() for r in rows if r.status in ("pending", "approved")]
    return {
        "run_id": last.run_id,
        "created_at": last.created_at.isoformat(),
        "assumptions": params,
        "proposals": [_proposal_out(r, names) for r in rows],
        "comparison": compare(views, active, now, a),
        "label": DATA_LABELS["demo"],
        "guardrail": "Recommendations only. Each transfer needs approval by an authorised officer; nothing is moved or purchased automatically.",
    }


class Decision(BaseModel):
    decision: str = Field(pattern="^(approved|rejected)$")
    note: str | None = None


@router.post("/optimizer/proposals/{proposal_id}/decision")
def decide(proposal_id: int, body: Decision, user: User = Depends(require("planner")), s: Session = Depends(get_session)):
    p = s.get(TransferProposal, proposal_id)
    if not p:
        raise HTTPException(404, "Proposal not found")
    if p.status != "pending":
        raise HTTPException(409, f"Proposal already {p.status}")
    p.status, p.decided_by, p.decided_at, p.decision_note = body.decision, user.name, utcnow(), body.note
    audit(s, user, f"transfer_{body.decision}", "transfer_proposal", proposal_id,
          {"item_code": p.item_code, "from": p.from_facility_id, "to": p.to_facility_id, "quantity": p.quantity, "note": body.note})
    s.commit()
    return {"ok": True, "status": p.status}
