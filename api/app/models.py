from datetime import date, datetime
from typing import Optional

from sqlmodel import Field, SQLModel


# Analytics layer (simulated official data, read-only)

class Region(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    country_id: int = Field(index=True)
    region_name: str
    country_name: str
    income_group: str
    population: int


class RegionalMetric(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    system_id: int = Field(index=True)
    country_id: int
    year: int
    quarter: Optional[int] = None
    metric: str = Field(index=True)
    value: float
    unit: str
    source: str
    scenario_flag: str


class PressureScore(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    year: int = Field(primary_key=True)
    icu_score: float
    ed_score: float
    elective_score: float
    vacancy_score: float
    burnout_score: float
    beds_score: float
    doctors_score: float
    nurses_score: float
    excess_mortality_score: float
    readmission_score: float
    operational_pressure: float
    workforce_pressure: float
    resource_scarcity: float
    health_outcome_pressure: float
    pressure_index: float
    pressure_level: str
    dominant_pressure: str
    components_available: int
    total_components_available: int
    reconciliation_error: float
    weighting: str


class Forecast(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    metric: str = Field(primary_key=True)
    period: int = Field(primary_key=True)
    predicted: float
    actual: float
    benchmark_prediction: float
    forecast_error: float
    model: str
    mae: float
    rmse: float
    r_squared: float
    benchmark_rmse: float
    rmse_improvement_pct: float
    prediction_type: str
    is_future_forecast: bool
    scenario_flag: str


class Recovery(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    metric: str = Field(primary_key=True)
    baseline_2019: Optional[float] = None
    acute_value: Optional[float] = None
    acute_period: Optional[str] = None
    value_2024: Optional[float] = None
    recovery_fraction: Optional[float] = None
    status: str


class RegionalIntelligence(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    country_id: int
    region_name: str
    country_name: str
    year: int
    pressure_index: float
    recovery_index: float
    pressure_level: str
    operational_pressure: float
    workforce_pressure: float
    resource_scarcity: float
    health_outcome_pressure: float
    dominant_pressure: str
    baseline_pressure: float
    peak_year: int
    peak_pressure: float
    pandemic_shock: float
    pressure_reduction: float
    remaining_recovery_gap: float
    recovery_status: str
    strategic_segment: str
    recommended_intervention: str
    pressure_rank: int
    scenario_flag: str


class ResourceAllocation(SQLModel, table=True):
    system_id: int = Field(primary_key=True)
    country_id: int
    region_name: str
    country_name: str
    pressure_index: float
    recovery_index: float
    remaining_recovery_gap: float
    dominant_pressure: str
    strategic_segment: str
    recommended_intervention: str
    allocation_rank: int
    allocation_priority_score: float
    equal_allocation: float
    equity_allocation: float
    priority_allocation: float
    careroute_allocation: float
    allocation_difference: float
    allocation_change_pct: float
    scenario_flag: str


class Finding(SQLModel, table=True):
    id: str = Field(primary_key=True)
    title: str
    value: float
    unit: str
    statement: str
    caveat: str


# Facility demo layer (synthetic)

class Facility(SQLModel, table=True):
    id: str = Field(primary_key=True)
    system_id: int = Field(index=True)
    name: str
    tier: str
    x_km: float
    y_km: float
    operating_status: str
    storage: str
    contact: str
    verified: bool
    updated_at: datetime
    source: str


class FacilityService(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    facility_id: str = Field(foreign_key="facility.id", index=True)
    service_code: str = Field(index=True)
    available: bool
    staff_ready: bool
    equipment_ready: bool
    suspended: bool
    suspended_reason: Optional[str] = None
    updated_at: datetime


class CapacitySnapshot(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    facility_id: str = Field(foreign_key="facility.id", index=True)
    capacity_unit: str
    capacity_total: int
    capacity_available: int
    reported_at: datetime
    reported_by: str


class InventoryItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    facility_id: str = Field(foreign_key="facility.id", index=True)
    item_code: str = Field(index=True)
    quantity: int
    unit: str
    reorder_threshold: int
    target_level: int
    avg_daily_use: float
    batch: Optional[str] = None
    expiry_date: Optional[date] = None
    updated_at: datetime


class TransferProposal(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    run_id: str = Field(index=True)
    item_code: str
    from_facility_id: str = Field(foreign_key="facility.id")
    to_facility_id: str = Field(foreign_key="facility.id")
    quantity: int
    batch: Optional[str] = None
    expiry_date: Optional[date] = None
    distance_km: float
    transport_hours: float
    rationale: str
    status: str = "pending"
    created_at: datetime
    decided_by: Optional[str] = None
    decided_at: Optional[datetime] = None
    decision_note: Optional[str] = None


class User(SQLModel, table=True):
    username: str = Field(primary_key=True)
    name: str
    role: str
    facility_id: Optional[str] = Field(default=None, foreign_key="facility.id")
    password_hash: str


class Patient(SQLModel, table=True):
    id: str = Field(primary_key=True)
    name: str
    dob: date
    sex: str


class Referral(SQLModel, table=True):
    id: str = Field(primary_key=True)
    patient_id: str = Field(foreign_key="patient.id", index=True)
    referring_facility_id: str = Field(foreign_key="facility.id")
    receiving_facility_id: str = Field(foreign_key="facility.id", index=True)
    service_code: str
    urgency: str
    reason: str
    allergies: str
    notes: Optional[str] = None
    status: str = "sent"
    token_hash: str = Field(index=True, unique=True)
    created_by: str
    created_at: datetime
    expires_at: datetime
    received_at: Optional[datetime] = None
    revoked_at: Optional[datetime] = None
    warnings: str = "[]"


class Observation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    referral_id: str = Field(foreign_key="referral.id", index=True)
    kind: str
    value: float
    unit: str
    measured_at: datetime
    author: str


class Investigation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    referral_id: str = Field(foreign_key="referral.id", index=True)
    test_name: str
    result: str
    unit: Optional[str] = None
    reference_range: Optional[str] = None
    tested_at: datetime
    source: str
    status: str
    author: str


class MedicationEvent(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    referral_id: str = Field(foreign_key="referral.id", index=True)
    medication: str
    dose: Optional[str] = None
    route: Optional[str] = None
    at: Optional[datetime] = None
    status: str
    author: str


class AuditEvent(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    at: datetime = Field(index=True)
    actor: str
    role: str
    action: str
    entity: str
    entity_id: str
    detail: str


class QuarantinedRow(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    source_file: str
    row_number: int
    raw: str
    reason: str
    loaded_at: datetime


class LoadRun(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    source_file: str
    layer: str
    rows_read: int
    rows_loaded: int
    rows_quarantined: int
    loaded_at: datetime
