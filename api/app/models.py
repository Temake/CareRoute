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
    pressure_index: float
    components_available: int
    weighting: str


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
