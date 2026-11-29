import secrets
from datetime import date, datetime, timedelta

from pydantic import BaseModel, Field

OBSERVATIONS = {
    "heart_rate": ("Heart rate", "bpm", 20, 250),
    "resp_rate": ("Respiratory rate", "breaths/min", 4, 60),
    "bp_systolic": ("Blood pressure (systolic)", "mmHg", 50, 260),
    "bp_diastolic": ("Blood pressure (diastolic)", "mmHg", 20, 160),
    "temperature": ("Temperature", "°C", 30, 43),
    "spo2": ("Oxygen saturation", "%", 50, 100),
    "glucose": ("Blood glucose", "mmol/L", 1, 40),
    "weight": ("Weight", "kg", 0.5, 300),
}
MED_STATUSES = ("prescribed", "dispensed", "administered", "unknown")
URGENCIES = ("routine", "urgent")
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
TOKEN_TTL = timedelta(hours=72)


class ObservationIn(BaseModel):
    kind: str
    value: float
    measured_at: datetime


class InvestigationIn(BaseModel):
    test_name: str = ""
    result: str = ""
    unit: str | None = None
    reference_range: str | None = None
    tested_at: datetime | None = None
    status: str = "final"


class MedicationIn(BaseModel):
    medication: str = ""
    dose: str | None = None
    route: str | None = None
    at: datetime | None = None
    status: str = ""


class ReferralIn(BaseModel):
    patient_id: str = ""
    identity_confirmed: bool = False
    receiving_facility_id: str = ""
    service_code: str = ""
    urgency: str = "routine"
    reason: str = ""
    allergies: str = ""
    notes: str | None = None
    observations: list[ObservationIn] = Field(default_factory=list)
    investigations: list[InvestigationIn] = Field(default_factory=list)
    medications: list[MedicationIn] = Field(default_factory=list)


def new_code() -> str:
    raw = "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))
    return f"{raw[:4]}-{raw[4:]}"


def normalise_code(code: str) -> str:
    raw = "".join(c for c in code.upper() if c.isalnum())
    return f"{raw[:4]}-{raw[4:]}" if len(raw) == 8 else raw


def validate(r: ReferralIn, *, patient_exists: bool, referring_id: str, receiving, now: datetime) -> tuple[list[dict], list[dict]]:
    errors, warnings = [], []

    def err(field, msg):
        errors.append({"field": field, "message": msg})

    def warn(field, msg):
        warnings.append({"field": field, "message": msg})

    if not patient_exists:
        err("patient_id", "Select a registered patient")
    if not r.identity_confirmed:
        err("identity_confirmed", "Confirm the patient's identity (name and date of birth) before referring")
    if r.urgency not in URGENCIES:
        err("urgency", "Emergencies must not use routine referral — call 999 / transfer via emergency services")
    if len(r.reason.strip()) < 10:
        err("reason", "Give a clear referral reason (at least 10 characters)")
    if not r.allergies.strip():
        err("allergies", "Record allergies, or state 'None known' or 'Unknown'")
    elif r.allergies.strip().lower() == "unknown":
        warn("allergies", "Allergy status unknown — receiving team must check")

    if not receiving:
        err("receiving_facility_id", "Select a receiving facility")
    else:
        fac, services = receiving
        svc = services.get(r.service_code)
        if fac.id == referring_id:
            err("receiving_facility_id", "Receiving facility must differ from the referring facility")
        if fac.operating_status == "closed":
            err("receiving_facility_id", f"{fac.name} is closed")
        if not svc:
            err("service_code", f"{fac.name} does not list this service")
        elif svc["suspended"] or not (svc["staff_ready"] and svc["equipment_ready"]):
            warn("service_code", f"{fac.name} reports this service as suspended or not ready — contact them before transfer")

    if not r.observations:
        err("observations", "Record at least one timestamped observation (vital sign)")
    for i, o in enumerate(r.observations):
        meta = OBSERVATIONS.get(o.kind)
        if not meta:
            err(f"observations.{i}", f"Unknown observation type '{o.kind}'")
            continue
        name, unit, lo, hi = meta
        if not lo <= o.value <= hi:
            err(f"observations.{i}", f"{name} {o.value} {unit} is outside the plausible range {lo}–{hi} — check units")
        at = o.measured_at.replace(tzinfo=None)
        if at > now + timedelta(minutes=5):
            err(f"observations.{i}", f"{name} time is in the future")
        elif now - at > timedelta(hours=24):
            warn(f"observations.{i}", f"{name} was measured more than 24 hours ago")

    if not r.investigations:
        warn("investigations", "No investigations recorded — confirm none were done")
    for i, t in enumerate(r.investigations):
        if not t.test_name.strip() or not t.result.strip():
            err(f"investigations.{i}", "Each investigation needs a test name and result")
        if not t.tested_at:
            err(f"investigations.{i}", "Each investigation needs the date/time it was done")

    if not r.medications:
        warn("medications", "No medications recorded — confirm none were prescribed or given")
    for i, m in enumerate(r.medications):
        if not m.medication.strip():
            err(f"medications.{i}", "Medication name is required")
        if m.status not in MED_STATUSES:
            err(f"medications.{i}", "State whether each medication was prescribed, dispensed, administered or unknown")
        if m.status == "administered" and not m.at:
            warn(f"medications.{i}", f"{m.medication or 'Medication'} marked administered without a time")
        if m.status in ("prescribed", "administered") and not m.dose:
            warn(f"medications.{i}", f"{m.medication or 'Medication'} has no dose recorded")
    return errors, warnings


def effective_status(ref, now: datetime) -> str:
    if ref.revoked_at:
        return "revoked"
    if ref.expires_at < now and ref.status != "received":
        return "expired"
    return ref.status


def mask_name(name: str) -> str:
    parts = name.split()
    return " ".join(p[0] + "." for p in parts)


def age(dob: date, today: date) -> int:
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
