"""Validate → quarantine → load. Usage: python -m pipeline.load [--reset] [--no-rebase]"""
import csv
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone

from pydantic import ValidationError
from sqlalchemy import delete, insert
from sqlmodel import Session

from app.auth import hash_password
from app.catalog import ITEMS, SERVICES, TIERS
from app.config import ANALYTICS_DIR, DEMO_DIR
from app.db import engine, init_db
from app.models import (AuditEvent, CapacitySnapshot, Facility, FacilityService, Finding, Forecast, InventoryItem,
                        Investigation, LoadRun, MedicationEvent, Observation, Patient, PressureScore, QuarantinedRow,
                        Recovery, Referral, Region, RegionalIntelligence, RegionalMetric, ResourceAllocation,
                        TransferProposal, User)

DEMO_USERS = [
    ("nurse.ashvale", "Nurse Ama Boateng", "referring_clinician", "R09-P01"),
    ("dr.ravenholt", "Dr Sam Whitfield", "receiving_clinician", "R09-S01"),
    ("dr.larchmere", "Dr Ifeoma Clarke", "receiving_clinician", "R09-G01"),
    ("admin.marbury", "Jo Patel (Facility admin)", "facility_admin", "R09-G02"),
    ("planner.r09", "Alex Morgan (Supply planner)", "planner", None),
]
DEMO_PATIENTS = [
    ("SYN-2041-7735", "Jordan Ellison", "1958-03-14", "M"),
    ("SYN-3318-0462", "Priya Natarajan", "1991-07-02", "F"),
    ("SYN-5520-1189", "Tomasz Wilk", "1976-11-23", "M"),
    ("SYN-6604-3021", "Grace Mensah", "2015-05-09", "F"),
    ("SYN-7782-5540", "Oliver Hart", "1949-01-30", "M"),
]

NOW_TZ = datetime.now(timezone.utc)
NOW = NOW_TZ.replace(tzinfo=None)


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return [{k: (v if v != "" else None) for k, v in r.items()} for r in csv.DictReader(f)]


def bulk_insert(s, model, rows):
    if s.bind.dialect.name != "postgresql":
        s.execute(insert(model), rows)
        return
    cols = [c for c in rows[0] if not (c == "id" and rows[0][c] is None)]
    cur = s.connection().connection.driver_connection.cursor()
    with cur.copy(f'COPY "{model.__tablename__}" ({", ".join(cols)}) FROM STDIN') as cp:
        for r in rows:
            cp.write_row([r[c] for c in cols])


def to_bool(v):
    if str(v).lower() in ("true", "1", "yes"):
        return True
    if str(v).lower() in ("false", "0", "no"):
        return False
    raise ValueError(f"not a boolean: {v!r}")


class Loader:
    def __init__(self, session, shift):
        self.s, self.shift = session, shift
        self.facility_ids = set()

    def run(self, path, model, layer, check=None, transform=None, key=None):
        rows, good, bad, seen = read_csv(path), [], 0, set()
        for i, raw in enumerate(rows, start=2):
            try:
                rec = transform(dict(raw)) if transform else raw
                if check:
                    check(rec)
                obj = model.model_validate(rec)
                if key:
                    k = key(obj)
                    if k in seen:
                        raise ValueError(f"duplicate key {k}")
                    seen.add(k)
                good.append(obj.model_dump())
            except (ValueError, ValidationError) as e:
                bad += 1
                reason = "; ".join(f"{'.'.join(map(str, x['loc']))}: {x['msg']}" for x in e.errors()) if isinstance(e, ValidationError) else str(e)
                self.s.add(QuarantinedRow(source_file=path.name, row_number=i, raw=json.dumps(raw), reason=reason, loaded_at=NOW))
        self.s.execute(delete(model))
        if good:
            bulk_insert(self.s, model, good)
        self.s.add(LoadRun(source_file=path.name, layer=layer, rows_read=len(rows), rows_loaded=len(good), rows_quarantined=bad, loaded_at=NOW))
        print(f"  {path.name:28} read {len(rows):>6}  loaded {len(good):>6}  quarantined {bad}")
        return good

    def ts(self, v):
        if v is None:
            raise ValueError("missing timestamp")
        return (datetime.fromisoformat(v) + self.shift).astimezone(timezone.utc).replace(tzinfo=None)

    def known_facility(self, r):
        if r["facility_id"] not in self.facility_ids:
            raise ValueError(f"unknown facility_id {r['facility_id']}")


def load_analytics(ld):
    print("analytics layer:")
    ld.run(ANALYTICS_DIR / "regions.csv", Region, "analytics", key=lambda o: o.system_id)
    ld.run(ANALYTICS_DIR / "regional_metrics.csv", RegionalMetric, "analytics", key=lambda o: (o.system_id, o.year, o.quarter, o.metric))
    ld.run(ANALYTICS_DIR / "pressure_scores.csv", PressureScore, "analytics", key=lambda o: (o.system_id, o.year))
    ld.run(ANALYTICS_DIR / "forecast.csv", Forecast, "analytics", key=lambda o: (o.system_id, o.metric, o.period))
    ld.run(ANALYTICS_DIR / "recovery.csv", Recovery, "analytics", key=lambda o: (o.system_id, o.metric))
    ld.run(ANALYTICS_DIR / "regional_intelligence.csv", RegionalIntelligence, "analytics", key=lambda o: o.system_id)
    ld.run(ANALYTICS_DIR / "resource_allocation.csv", ResourceAllocation, "analytics", key=lambda o: o.system_id)
    findings = json.loads((ANALYTICS_DIR / "findings.json").read_text(encoding="utf-8"))
    ld.s.execute(delete(Finding))
    ld.s.execute(insert(Finding), [Finding.model_validate(f).model_dump() for f in findings])
    print(f"  {'findings.json':28} loaded {len(findings)}")


def load_demo(ld):
    print("demo layer (synthetic):")

    def facility(r):
        if r["tier"] not in TIERS:
            raise ValueError(f"unknown tier {r['tier']}")
        if r["x_km"] is None or r["y_km"] is None:
            raise ValueError("missing coordinates")
        if r["operating_status"] not in ("open", "closed", "restricted"):
            raise ValueError(f"bad operating_status {r['operating_status']}")
        r["id"] = r.pop("facility_id")
        r["verified"] = to_bool(r["verified"])
        r["updated_at"] = ld.ts(r["updated_at"])
        r["source"] = "synthetic"
        return r

    rows = ld.run(DEMO_DIR / "facilities.csv", Facility, "demo", transform=facility, key=lambda o: o.id)
    ld.facility_ids = {r["id"] for r in rows}
    ld.s.flush()

    def service(r):
        ld.known_facility(r)
        if r["service_code"] not in SERVICES:
            raise ValueError(f"unknown service_code {r['service_code']}")
        for k in ("available", "staff_ready", "equipment_ready", "suspended"):
            r[k] = to_bool(r[k])
        r["updated_at"] = ld.ts(r["updated_at"])
        return r

    ld.run(DEMO_DIR / "services.csv", FacilityService, "demo", transform=service, key=lambda o: (o.facility_id, o.service_code))

    def capacity(r):
        ld.known_facility(r)
        total, avail = int(r["capacity_total"]), int(r["capacity_available"])
        if total < 0 or avail < 0 or avail > total:
            raise ValueError(f"implausible capacity {avail}/{total}")
        r["reported_at"] = ld.ts(r["reported_at"])
        return r

    ld.run(DEMO_DIR / "capacity.csv", CapacitySnapshot, "demo", transform=capacity)

    def inventory(r):
        ld.known_facility(r)
        if r["item_code"] not in ITEMS:
            raise ValueError(f"unknown item_code {r['item_code']}")
        if int(r["quantity"]) < 0:
            raise ValueError(f"negative quantity {r['quantity']}")
        if int(r["reorder_threshold"]) > int(r["target_level"]):
            raise ValueError("reorder_threshold above target_level")
        if r["expiry_date"]:
            try:
                r["expiry_date"] = date.fromisoformat(r["expiry_date"]) + timedelta(days=ld.shift.days)
            except ValueError:
                raise ValueError(f"invalid expiry_date {r['expiry_date']}")
        r["updated_at"] = ld.ts(r["updated_at"])
        return r

    ld.run(DEMO_DIR / "inventory.csv", InventoryItem, "demo", transform=inventory, key=lambda o: (o.facility_id, o.item_code, o.batch))

    password = os.getenv("DEMO_PASSWORD", "careroute2026")
    ld.s.add_all([User(username=u, name=n, role=r, facility_id=f, password_hash=hash_password(password)) for u, n, r, f in DEMO_USERS])
    ld.s.add_all([Patient(id=i, name=n, dob=date.fromisoformat(d), sex=x) for i, n, d, x in DEMO_PATIENTS])
    print(f"  demo users {len(DEMO_USERS)}, synthetic patients {len(DEMO_PATIENTS)}")


def main(argv):
    init_db(drop="--reset" in argv)
    manifest = json.loads((DEMO_DIR / "manifest.json").read_text())
    shift = timedelta(0) if "--no-rebase" in argv else NOW_TZ - datetime.fromisoformat(manifest["anchor"])
    with Session(engine) as s:
        s.execute(delete(QuarantinedRow))
        s.execute(delete(LoadRun))
        for m in (Observation, Investigation, MedicationEvent, Referral, Patient, User, TransferProposal, AuditEvent,
                  InventoryItem, CapacitySnapshot, FacilityService):
            s.execute(delete(m))
        ld = Loader(s, shift)
        load_analytics(ld)
        load_demo(ld)
        s.commit()
    print(f"done (demo timestamps shifted by {shift})")


if __name__ == "__main__":
    main(sys.argv[1:])
