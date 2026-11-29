"""Deterministic synthetic facility/stock data for UK Region 09 (fictional), incl. planted edge cases and invalid rows."""
import csv
import json
import random
from datetime import datetime, timedelta, timezone

from app.catalog import ITEMS, SERVICES
from app.config import DEMO_DIR, DEMO_SYSTEM_ID

rng = random.Random(254)
ANCHOR = datetime(2026, 11, 29, 9, 0, tzinfo=timezone.utc)

PRIMARY_SERVICES = ["antenatal", "lab_tests", "diabetes_care", "vaccination", "mental_health"]
GENERAL_SERVICES = ["emergency", "maternity", "antenatal", "lab_tests", "imaging", "general_surgery",
                    "diabetes_care", "respiratory", "paediatrics", "vaccination", "mental_health"]
SPECIALIST_SERVICES = ["emergency", "maternity", "lab_tests", "imaging", "general_surgery", "dialysis",
                       "respiratory", "paediatrics", "mental_health"]

FACILITIES = [
    ("R09-P01", "Ashvale Primary Care Centre", "primary", 12.5, 24.0, ["respiratory"]),
    ("R09-P02", "Brindlecote Health Centre", "primary", 22.0, 27.5, []),
    ("R09-P03", "Calderwick Medical Centre", "primary", 31.0, 22.0, ["paediatrics"]),
    ("R09-P04", "Dunmere Health Centre", "primary", 37.5, 14.0, ["maternity"]),
    ("R09-P05", "Elmsworth Primary Care Centre", "primary", 26.0, 8.0, ["respiratory"]),
    ("R09-P06", "Fennick Cross Health Centre", "primary", 16.0, 2.5, ["paediatrics"]),
    ("R09-P07", "Greyhollow Medical Centre", "primary", 5.0, 6.0, []),
    ("R09-P08", "Hallowmere Health Centre", "primary", 2.0, 16.5, []),
    ("R09-P09", "Ivelstone Primary Care Centre", "primary", 9.0, 13.0, ["respiratory"]),
    ("R09-P10", "Juniper Vale Health Centre", "primary", 19.0, 18.5, []),
    ("R09-P11", "Kestrel Park Medical Centre", "primary", 29.5, 15.5, []),
    ("R09-G01", "Larchmere General Hospital", "general", 17.5, 22.0, []),
    ("R09-G02", "Marbury Gate Hospital", "general", 33.0, 19.0, []),
    ("R09-G03", "Oakhurst Rise General Hospital", "general", 22.5, 4.5, []),
    ("R09-G04", "Pennyfold District Hospital", "general", 6.5, 9.5, []),
    ("R09-G05", "Quarrybank General Hospital", "general", 27.0, 26.5, []),
    ("R09-S01", "Ravenholt University Hospital", "specialist", 21.0, 13.5, []),
    ("R09-S02", "Sallowmead Renal & Cardiac Centre", "specialist", 12.0, 17.0, []),
]

STALE = {"R09-G05"}
CLOSED = {"R09-P07"}
NO_COLD_CHAIN = {"R09-P08"}
SUSPENDED = {("R09-P04", "maternity"): "Midwife shortage — deliveries diverted"}
NOT_READY = {("R09-G01", "general_surgery"): "staff", ("R09-G03", "imaging"): "equipment"}

# (facility, item): (qty_factor_of_target, expiry_days)
PLANTED_STOCK = {
    ("R09-P02", "insulin"): (0.15, 120),
    ("R09-P05", "oxygen"): (0.0, None),
    ("R09-G02", "vaccines"): (3.2, 12),
    ("R09-P03", "vaccines"): (0.1, 200),
    ("R09-P06", "vaccines"): (0.2, 180),
    ("R09-G04", "iv_fluids"): (2.8, 240),
    ("R09-G01", "iv_fluids"): (0.12, 300),
    ("R09-S01", "blood_units"): (0.2, 25),
    ("R09-G03", "oxytocin"): (1.0, 9),
}


def iso(dt):
    return dt.isoformat()


def hours_ago(fid, lo=1, hi=18):
    return ANCHOR - timedelta(hours=(rng.uniform(100, 130) if fid in STALE else rng.uniform(lo, hi)))


def services_for(tier, extra):
    base = {"primary": PRIMARY_SERVICES, "general": GENERAL_SERVICES, "specialist": SPECIALIST_SERVICES}[tier]
    return list(dict.fromkeys(base + extra))


def build():
    facilities, services, capacity, inventory = [], [], [], []
    for fid, name, tier, x, y, extra in FACILITIES:
        updated = hours_ago(fid)
        storage = ["ambient"] if fid in NO_COLD_CHAIN else ["ambient", "cold_chain"]
        if tier != "primary":
            storage.append("blood_bank")
        facilities.append({
            "facility_id": fid, "system_id": DEMO_SYSTEM_ID, "name": name, "tier": tier,
            "x_km": x, "y_km": y, "operating_status": "closed" if fid in CLOSED else "open",
            "storage": ";".join(storage), "contact": f"0300 555 {rng.randint(1000, 9999)}",
            "verified": "false" if fid in STALE else "true", "updated_at": iso(updated),
        })

        offered = services_for(tier, extra)
        for code in offered:
            not_ready = NOT_READY.get((fid, code))
            services.append({
                "facility_id": fid, "service_code": code, "available": "true",
                "staff_ready": "false" if not_ready == "staff" else "true",
                "equipment_ready": "false" if not_ready == "equipment" else "true",
                "suspended": "true" if (fid, code) in SUSPENDED else "false",
                "suspended_reason": SUSPENDED.get((fid, code), ""), "updated_at": iso(updated),
            })

        unit, total = ("same-day slots", rng.randint(30, 60)) if tier == "primary" else ("beds", rng.randint(180, 420) if tier == "general" else rng.randint(450, 800))
        occupancy = rng.uniform(0.82, 0.99)
        capacity.append({
            "facility_id": fid, "capacity_unit": unit, "capacity_total": total,
            "capacity_available": max(0, round(total * (1 - occupancy))), "reported_at": iso(updated),
            "reported_by": "synthetic-seed",
        })

        items = sorted({i for c in offered for i in SERVICES[c]["items"]})
        for code in items:
            if ITEMS[code]["storage"] not in storage:
                continue
            scale = {"primary": 1, "general": 4, "specialist": 6}[tier]
            daily = round(rng.uniform(0.8, 3.0) * scale, 1)
            threshold, target = round(daily * 7), round(daily * 21)
            factor, expiry_days = PLANTED_STOCK.get((fid, code), (rng.uniform(0.75, 1.4), rng.randint(60, 400)))
            inventory.append({
                "facility_id": fid, "item_code": code, "quantity": round(target * factor), "unit": ITEMS[code]["unit"],
                "reorder_threshold": threshold, "target_level": target, "avg_daily_use": daily,
                "batch": f"B{rng.randint(10000, 99999)}",
                "expiry_date": (ANCHOR + timedelta(days=expiry_days)).date().isoformat() if expiry_days else "",
                "updated_at": iso(updated),
            })

    # invalid rows the pipeline must quarantine
    facilities.append({**facilities[0], "facility_id": "R09-P99", "name": "Missing Coordinates Clinic", "x_km": "", "y_km": ""})
    services.append({**services[0], "service_code": "teleportation"})
    capacity.append({**capacity[-1], "capacity_available": capacity[-1]["capacity_total"] + 50})
    inventory += [
        {**inventory[0], "quantity": -12},
        {**inventory[1], "facility_id": "R09-X42"},
        {**inventory[2], "expiry_date": "2026-02-30"},
        {**inventory[3], "item_code": "paracetamol"},
        dict(inventory[4]),
    ]
    return {"facilities": facilities, "services": services, "capacity": capacity, "inventory": inventory}


def main():
    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    for name, rows in build().items():
        with open(DEMO_DIR / f"{name}.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            w.writerows(rows)
        print(f"{name}.csv: {len(rows)} rows")
    (DEMO_DIR / "manifest.json").write_text(json.dumps({
        "anchor": iso(ANCHOR), "seed": 254, "system_id": DEMO_SYSTEM_ID,
        "label": "SYNTHETIC — fictional facilities in fictional UK Region 09; not real hospitals or stock.",
        "note": "Timestamps and expiry dates are rebased to load time so freshness and expiry states stay reproducible.",
    }, indent=2))


if __name__ == "__main__":
    main()
