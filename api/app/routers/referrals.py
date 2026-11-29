import json
import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlmodel import Session, func, select

from ..auth import ROLES, current_user, public_user, require, set_session, verify_password, keyed_hash, COOKIE
from ..catalog import SERVICES, TIERS
from ..db import get_session
from ..models import (AuditEvent, Facility, FacilityService, Investigation, MedicationEvent, Observation, Patient,
                      Referral, User)
from ..services.referrals import (OBSERVATIONS, TOKEN_TTL, ReferralIn, age, effective_status, mask_name, new_code,
                                  normalise_code, validate)

router = APIRouter(prefix="/api", tags=["auth", "referrals"])
SAFETY_NOTE = ("This record supports, and does not replace, clinical judgement. The receiving clinician decides what "
               "assessment or repeat tests are clinically required.")
MAX_FAILED = 5
FAILED_WINDOW = timedelta(minutes=15)


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def audit(s: Session, user: User, action: str, entity_id: str, detail: dict):
    s.add(AuditEvent(at=utcnow(), actor=user.username, role=user.role, action=action, entity="referral",
                     entity_id=entity_id, detail=json.dumps(detail, default=str)))


class LoginIn(BaseModel):
    username: str
    password: str


@router.post("/auth/login")
def login(body: LoginIn, request: Request, response: Response, s: Session = Depends(get_session)):
    user = s.get(User, body.username.strip().lower())
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Invalid username or password")
    set_session(response, request, user)
    return public_user(user)


@router.post("/auth/logout")
def logout(response: Response):
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/auth/me")
def me(user: User | None = Depends(current_user), s: Session = Depends(get_session)):
    if not user:
        return {"user": None}
    fac = s.get(Facility, user.facility_id) if user.facility_id else None
    return {"user": {**public_user(user), "facility": fac.name if fac else "UK Region 09 (all facilities)"}}


@router.get("/auth/demo-accounts")
def demo_accounts(s: Session = Depends(get_session)):
    users = s.exec(select(User).order_by(User.role)).all()
    names = {f.id: f.name for f in s.exec(select(Facility))}
    return [{"username": u.username, "name": u.name, "role_label": ROLES[u.role],
             "facility": names.get(u.facility_id, "UK Region 09")} for u in users]


@router.get("/patients")
def patients(user: User = Depends(require("referring_clinician")), s: Session = Depends(get_session)):
    today = utcnow().date()
    return [{"id": p.id, "name": p.name, "dob": p.dob.isoformat(), "age": age(p.dob, today), "sex": p.sex}
            for p in s.exec(select(Patient).order_by(Patient.name))]


@router.get("/referrals/options")
def options(user: User = Depends(require("referring_clinician")), s: Session = Depends(get_session)):
    facilities = s.exec(select(Facility).where(Facility.id != user.facility_id, Facility.operating_status != "closed")
                        .order_by(Facility.tier.desc(), Facility.name)).all()
    offered = {}
    for svc in s.exec(select(FacilityService)):
        offered.setdefault(svc.facility_id, []).append(svc.service_code)
    return {
        "facilities": [{"id": f.id, "name": f.name, "tier_label": TIERS[f.tier], "services": sorted(offered.get(f.id, []))} for f in facilities],
        "services": [{"code": k, "name": v["name"]} for k, v in SERVICES.items() if not v["emergency"]],
        "observations": [{"kind": k, "name": v[0], "unit": v[1], "min": v[2], "max": v[3]} for k, v in OBSERVATIONS.items()],
    }


def _receiving(s: Session, facility_id: str):
    fac = s.get(Facility, facility_id) if facility_id else None
    if not fac:
        return None
    services = {x.service_code: x.model_dump() for x in s.exec(select(FacilityService).where(FacilityService.facility_id == fac.id))}
    return fac, services


def _check(body: ReferralIn, user: User, s: Session):
    return validate(body, patient_exists=bool(body.patient_id and s.get(Patient, body.patient_id)),
                    referring_id=user.facility_id, receiving=_receiving(s, body.receiving_facility_id), now=utcnow())


@router.post("/referrals/check")
def check(body: ReferralIn, user: User = Depends(require("referring_clinician")), s: Session = Depends(get_session)):
    errors, warnings = _check(body, user, s)
    return {"valid": not errors, "errors": errors, "warnings": warnings}


@router.post("/referrals")
def create(body: ReferralIn, user: User = Depends(require("referring_clinician")), s: Session = Depends(get_session)):
    errors, warnings = _check(body, user, s)
    if errors:
        raise HTTPException(422, {"message": "Referral incomplete", "errors": errors, "warnings": warnings})
    now = utcnow()
    code = new_code()
    ref = Referral(id=uuid.uuid4().hex[:10], patient_id=body.patient_id, referring_facility_id=user.facility_id,
                   receiving_facility_id=body.receiving_facility_id, service_code=body.service_code, urgency=body.urgency,
                   reason=body.reason.strip(), allergies=body.allergies.strip(), notes=(body.notes or "").strip() or None,
                   token_hash=keyed_hash(code), created_by=user.username, created_at=now, expires_at=now + TOKEN_TTL,
                   warnings=json.dumps(warnings))
    s.add(ref)
    s.flush()
    for o in body.observations:
        s.add(Observation(referral_id=ref.id, kind=o.kind, value=o.value, unit=OBSERVATIONS[o.kind][1],
                          measured_at=o.measured_at.replace(tzinfo=None), author=user.username))
    for t in body.investigations:
        s.add(Investigation(referral_id=ref.id, test_name=t.test_name.strip(), result=t.result.strip(), unit=t.unit,
                            reference_range=t.reference_range, tested_at=t.tested_at.replace(tzinfo=None),
                            source=user.facility_id, status=t.status, author=user.username))
    for m in body.medications:
        s.add(MedicationEvent(referral_id=ref.id, medication=m.medication.strip(), dose=m.dose, route=m.route,
                              at=m.at.replace(tzinfo=None) if m.at else None, status=m.status, author=user.username))
    audit(s, user, "referral_create", ref.id, {"to": ref.receiving_facility_id, "service": ref.service_code, "warnings": len(warnings)})
    s.commit()
    return {"id": ref.id, "code": code, "expires_at": ref.expires_at.isoformat(), "warnings": warnings,
            "note": "Give this code to the patient. It contains no medical information and is shown only once."}


@router.get("/referrals")
def list_referrals(user: User = Depends(require("referring_clinician", "receiving_clinician")), s: Session = Depends(get_session)):
    now = utcnow()
    col = Referral.referring_facility_id if user.role == "referring_clinician" else Referral.receiving_facility_id
    rows = s.exec(select(Referral).where(col == user.facility_id).order_by(Referral.created_at.desc()).limit(50)).all()
    names = {f.id: f.name for f in s.exec(select(Facility))}
    patients = {p.id: p for p in s.exec(select(Patient))}
    return [{
        "id": r.id, "patient": mask_name(patients[r.patient_id].name), "service": SERVICES[r.service_code]["name"],
        "urgency": r.urgency, "from": names[r.referring_facility_id], "to": names[r.receiving_facility_id],
        "status": effective_status(r, now), "created_at": r.created_at.isoformat(), "expires_at": r.expires_at.isoformat(),
    } for r in rows]


@router.post("/referrals/{referral_id}/revoke")
def revoke(referral_id: str, user: User = Depends(require("referring_clinician")), s: Session = Depends(get_session)):
    ref = s.get(Referral, referral_id)
    if not ref or ref.referring_facility_id != user.facility_id:
        raise HTTPException(404, "Referral not found")
    if ref.revoked_at:
        raise HTTPException(409, "Already revoked")
    ref.revoked_at, ref.status = utcnow(), "revoked"
    audit(s, user, "referral_revoke", ref.id, {})
    s.commit()
    return {"ok": True}


class RetrieveIn(BaseModel):
    code: str
    dob: date
    id_last4: str


@router.post("/referrals/retrieve")
def retrieve(body: RetrieveIn, user: User = Depends(require("receiving_clinician")), s: Session = Depends(get_session)):
    now = utcnow()
    failed = s.exec(select(func.count()).select_from(AuditEvent).where(
        AuditEvent.actor == user.username, AuditEvent.action == "referral_access_denied",
        AuditEvent.at > now - FAILED_WINDOW)).one()
    if failed >= MAX_FAILED:
        raise HTTPException(429, "Too many failed attempts. Wait 15 minutes or contact the referring facility.")

    def deny(reason: str, ref_id: str = "-", status: int = 403):
        audit(s, user, "referral_access_denied", ref_id, {"reason": reason})
        s.commit()
        raise HTTPException(status, reason)

    ref = s.exec(select(Referral).where(Referral.token_hash == keyed_hash(normalise_code(body.code)))).first()
    if not ref:
        deny("Code not recognised", status=404)
    if ref.revoked_at:
        deny("This referral has been revoked by the referring facility", ref.id)
    if ref.expires_at < now:
        deny("This referral code has expired — contact the referring facility", ref.id)
    if ref.receiving_facility_id != user.facility_id:
        deny("This referral is addressed to a different facility", ref.id)
    patient = s.get(Patient, ref.patient_id)
    if patient.dob != body.dob or patient.id[-4:].upper() != body.id_last4.strip().upper():
        deny("Patient identity check failed — verify date of birth and ID with the patient", ref.id)

    if not ref.received_at:
        ref.received_at, ref.status = now, "received"
    audit(s, user, "referral_view", ref.id, {"patient": patient.id})
    s.commit()

    names = {f.id: f.name for f in s.exec(select(Facility))}
    authors = {u.username: f"{u.name} ({ROLES[u.role]})" for u in s.exec(select(User))}
    obs = s.exec(select(Observation).where(Observation.referral_id == ref.id).order_by(Observation.measured_at)).all()
    tests = s.exec(select(Investigation).where(Investigation.referral_id == ref.id).order_by(Investigation.tested_at)).all()
    meds = s.exec(select(MedicationEvent).where(MedicationEvent.referral_id == ref.id)).all()
    return {
        "referral": {**ref.model_dump(exclude={"token_hash", "warnings"}), "status": effective_status(ref, now),
                     "service": SERVICES[ref.service_code]["name"], "from": names[ref.referring_facility_id],
                     "to": names[ref.receiving_facility_id], "created_by": authors.get(ref.created_by, ref.created_by),
                     "warnings": json.loads(ref.warnings)},
        "patient": {"id": patient.id, "name": patient.name, "dob": patient.dob.isoformat(), "age": age(patient.dob, now.date()), "sex": patient.sex},
        "observations": [{**o.model_dump(), "name": OBSERVATIONS[o.kind][0], "author": authors.get(o.author, o.author)} for o in obs],
        "investigations": [{**t.model_dump(), "source": names.get(t.source, t.source), "author": authors.get(t.author, t.author)} for t in tests],
        "medications": {st: [{**m.model_dump(), "author": authors.get(m.author, m.author)} for m in meds if m.status == st]
                        for st in ("administered", "dispensed", "prescribed", "unknown")},
        "safety_note": SAFETY_NOTE,
        "label": "Synthetic patient and referral — not real clinical data.",
    }
