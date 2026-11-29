"""Greedy constrained redistribution (addendum §4.3) and baseline-vs-scenario simulation. Not an optimal solver."""
from dataclasses import asdict, dataclass
from datetime import date, datetime
from math import ceil, hypot

from ..catalog import ITEMS
from .matching import FacilityView, freshness

DEMAND_SCENARIOS = {"low": 0.8, "base": 1.0, "high": 1.25}
MAX_DONORS = 3


@dataclass
class Assumptions:
    lead_time_days: int = 7
    max_km: float = 25.0
    speed_kmh: float = 30.0
    handling_hours: float = 2.0
    horizon_days: int = 30


@dataclass
class Position:
    facility: FacilityView
    row: dict
    usable: float
    days_to_expiry: int | None
    transferable: float = 0.0
    expiring_excess: float = 0.0
    need: float = 0.0


def _positions(facilities: list[FacilityView], now: datetime, a: Assumptions):
    today = now.date()
    out, skipped = [], []
    for f in facilities:
        if f.operating_status == "closed":
            continue
        stale = freshness(f.updated_at, f.verified, now)["state"] == "unverified"
        for r in f.inventory:
            if stale:
                skipped.append({"facility_id": f.id, "facility": f.name, "item_code": r["item_code"],
                                "reason": "Stock data unverified — confirm before including in redistribution"})
                continue
            dte = (r["expiry_date"] - today).days if r["expiry_date"] else None
            usable = 0 if dte is not None and dte < 0 else r["quantity"]
            daily = r["avg_daily_use"]
            p = Position(f, r, usable, dte)
            safe_surplus = max(0.0, usable - r["reorder_threshold"] - daily * a.lead_time_days)
            p.expiring_excess = max(0.0, usable - daily * dte) if dte is not None else 0.0
            p.transferable = max(safe_surplus, p.expiring_excess)
            if usable <= r["reorder_threshold"]:
                p.need = max(0.0, r["target_level"] - usable)
            out.append(p)
    return out, skipped


def propose(facilities: list[FacilityView], now: datetime, a: Assumptions) -> dict:
    positions, skipped = _positions(facilities, now, a)
    needs = sorted([p for p in positions if p.need > 0], key=lambda p: (p.usable > 0, p.usable / max(p.row["reorder_threshold"], 1)))
    proposals, unmet = [], []

    for rec in needs:
        code = rec.row["item_code"]
        storage = ITEMS[code]["storage"]
        if storage not in rec.facility.storage_types:
            unmet.append({"facility_id": rec.facility.id, "facility": rec.facility.name, "item_code": code,
                          "units": round(rec.need), "reason": f"Facility lacks {storage.replace('_', ' ')} storage"})
            continue
        donors = []
        for d in positions:
            if d.row["item_code"] != code or d.facility.id == rec.facility.id or d.transferable < 1:
                continue
            km = hypot(d.facility.x_km - rec.facility.x_km, d.facility.y_km - rec.facility.y_km)
            if km <= a.max_km:
                donors.append((d.expiring_excess <= 0, d.days_to_expiry if d.days_to_expiry is not None else 10**6, km, d))
        donors.sort(key=lambda t: t[:3])

        min_qty = max(1, int(rec.need * 0.1))
        for _, _, km, d in donors[:MAX_DONORS]:
            if rec.need < 1:
                break
            hours = km / a.speed_kmh + a.handling_hours
            qty = min(rec.need, d.transferable)
            if d.days_to_expiry is not None:
                usable_days = d.days_to_expiry - ceil(hours / 24)
                qty = min(qty, rec.row["avg_daily_use"] * max(usable_days, 0))
            qty = int(qty)
            if qty < min_qty:
                continue
            near_expiry = d.expiring_excess > 0
            why = (f"{rec.facility.name} has {int(rec.usable)} {rec.row['unit']} (reorder level {rec.row['reorder_threshold']}); "
                   f"{d.facility.name} holds {int(d.transferable)} transferable"
                   + (f", of which {int(d.expiring_excess)} would expire unused in {d.days_to_expiry} days" if near_expiry else " above its safety stock and lead-time demand")
                   + f". {km:.1f} km, ~{hours:.1f}h.")
            proposals.append({
                "item_code": code, "item_name": ITEMS[code]["name"], "unit": rec.row["unit"],
                "from_facility_id": d.facility.id, "from_facility": d.facility.name,
                "to_facility_id": rec.facility.id, "to_facility": rec.facility.name,
                "quantity": qty, "batch": d.row["batch"], "expiry_date": d.row["expiry_date"],
                "distance_km": round(km, 1), "transport_hours": round(hours, 1), "rationale": why,
                "near_expiry": near_expiry,
            })
            d.transferable -= qty
            d.expiring_excess = max(0.0, d.expiring_excess - qty)
            rec.need -= qty
        if rec.need >= 1:
            unmet.append({"facility_id": rec.facility.id, "facility": rec.facility.name, "item_code": code,
                          "units": round(rec.need), "reason": f"No compatible surplus within {a.max_km:g} km — procurement may be needed"})

    return {"proposals": proposals, "unmet": unmet, "skipped": skipped, "assumptions": asdict(a)}


def _simulate(batches: list[tuple[float, int | None]], daily: float, threshold: float, target: float,
              lead_time: int, horizon: int) -> dict:
    stock = [[q, e] for q, e in batches if q > 0]
    expired = unmet = ordered = 0.0
    stockout_days = 0
    pending: list[tuple[int, float]] = []
    for day in range(horizon):
        for arrival in [o for o in pending if o[0] == day]:
            stock.append([arrival[1], None])
            pending.remove(arrival)
        for b in stock:
            if b[1] is not None and b[1] < day and b[0] > 0:
                expired += b[0]
                b[0] = 0
        stock.sort(key=lambda b: (b[1] is None, b[1] or 0))
        want = daily
        for b in stock:
            take = min(b[0], want)
            b[0] -= take
            want -= take
        if want > 1e-9:
            unmet += want
            stockout_days += 1
        on_hand = sum(b[0] for b in stock)
        if on_hand <= threshold and not pending:
            qty = max(0.0, target - on_hand)
            ordered += qty
            pending.append((day + lead_time, qty))
    return {"expired": expired, "unmet": unmet, "ordered": ordered, "stockout_days": stockout_days}


def compare(facilities: list[FacilityView], proposals: list[dict], now: datetime, a: Assumptions) -> dict:
    today = now.date()
    base_batches: dict[tuple[str, str], list] = {}
    daily: dict[tuple[str, str], float] = {}
    for f in facilities:
        if f.operating_status == "closed":
            continue
        for r in f.inventory:
            k = (f.id, r["item_code"])
            dte = (r["expiry_date"] - today).days if r["expiry_date"] else None
            base_batches.setdefault(k, []).append([float(r["quantity"]), dte, r["batch"]])
            daily[k] = (r["avg_daily_use"], r["reorder_threshold"], r["target_level"])

    scen_batches = {k: [list(b) for b in v] for k, v in base_batches.items()}
    for p in proposals:
        src = scen_batches.get((p["from_facility_id"], p["item_code"]), [])
        for b in src:
            if b[2] == p["batch"]:
                b[0] -= p["quantity"]
                dst = scen_batches.setdefault((p["to_facility_id"], p["item_code"]), [])
                dst.append([float(p["quantity"]), b[1], b[2]])
                break

    results = {}
    for name, factor in DEMAND_SCENARIOS.items():
        per_item: dict[str, dict] = {}
        for label_, batches in (("baseline", base_batches), ("scenario", scen_batches)):
            for k, bs in batches.items():
                use, thr, tgt = daily[k]
                sim = _simulate([(q, e) for q, e, _ in bs], use * factor, thr, tgt, a.lead_time_days, a.horizon_days)
                m = per_item.setdefault(k[1], {"item_code": k[1], "item_name": ITEMS[k[1]]["name"], "unit": ITEMS[k[1]]["unit"],
                                               "baseline": {"expired": 0, "unmet": 0, "ordered": 0, "stockout_days": 0},
                                               "scenario": {"expired": 0, "unmet": 0, "ordered": 0, "stockout_days": 0}})
                for mk, mv in sim.items():
                    m[label_][mk] += mv
        items = []
        for m in per_item.values():
            for side in ("baseline", "scenario"):
                m[side] = {mk: round(mv) for mk, mv in m[side].items()}
            m["procurement_avoided"] = m["baseline"]["ordered"] - m["scenario"]["ordered"]
            m["shortfall_avoided"] = m["baseline"]["unmet"] - m["scenario"]["unmet"]
            m["waste_avoided"] = m["baseline"]["expired"] - m["scenario"]["expired"]
            items.append(m)
        items.sort(key=lambda m: m["item_code"])
        results[name] = {
            "demand_factor": factor,
            "items": items,
            "stockout_days": {"baseline": sum(m["baseline"]["stockout_days"] for m in items),
                              "scenario": sum(m["scenario"]["stockout_days"] for m in items)},
        }
    return {
        "horizon_days": a.horizon_days,
        "scenarios": results,
        "transfers": {"count": len(proposals), "units": sum(p["quantity"] for p in proposals),
                      "km": round(sum(p["distance_km"] for p in proposals), 1)},
        "method": ("Daily first-expiry-first-out simulation per facility and item over the horizon. Demand = average daily use × "
                   "scenario factor. Routine reordering: when stock on hand falls to the reorder level, an order up to target "
                   "arrives after the lead time. Baseline = no transfers; scenario = proposed transfers arrive on day 0. "
                   "Procurement avoided = units ordered in baseline − scenario (includes donors reordering later). "
                   "Units are per item and are not summed across items."),
    }
