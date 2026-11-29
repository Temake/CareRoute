from collections import defaultdict

from sqlmodel import Session, select

from .config import DEMO_SYSTEM_ID
from .models import CapacitySnapshot, Facility, FacilityService, InventoryItem
from .services.matching import FacilityView


def facility_views(s: Session, system_id: int = DEMO_SYSTEM_ID) -> list[FacilityView]:
    facilities = s.exec(select(Facility).where(Facility.system_id == system_id).order_by(Facility.id)).all()
    ids = [f.id for f in facilities]
    services, capacity, inventory = defaultdict(dict), {}, defaultdict(list)
    for r in s.exec(select(FacilityService).where(FacilityService.facility_id.in_(ids))):
        services[r.facility_id][r.service_code] = r.model_dump()
    for r in s.exec(select(CapacitySnapshot).where(CapacitySnapshot.facility_id.in_(ids)).order_by(CapacitySnapshot.reported_at)):
        capacity[r.facility_id] = r.model_dump()
    for r in s.exec(select(InventoryItem).where(InventoryItem.facility_id.in_(ids))):
        inventory[r.facility_id].append(r.model_dump())
    return [
        FacilityView(id=f.id, name=f.name, tier=f.tier, x_km=f.x_km, y_km=f.y_km, operating_status=f.operating_status,
                     contact=f.contact, verified=f.verified, updated_at=f.updated_at, services=services[f.id],
                     capacity=capacity.get(f.id), inventory=inventory[f.id], storage_types=tuple(f.storage.split(";")))
        for f in facilities
    ]
