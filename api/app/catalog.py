SERVICES = {
    "emergency": {"name": "Emergency / A&E", "emergency": True, "items": []},
    "maternity": {"name": "Maternity & delivery", "emergency": False, "items": ["oxytocin", "iv_fluids", "gloves"]},
    "antenatal": {"name": "Antenatal care", "emergency": False, "items": ["test_kits"]},
    "lab_tests": {"name": "Laboratory tests", "emergency": False, "items": ["test_kits", "gloves"]},
    "imaging": {"name": "Diagnostic imaging (X-ray/CT)", "emergency": False, "items": []},
    "general_surgery": {"name": "Elective surgery", "emergency": False, "items": ["iv_fluids", "antibiotics", "gloves", "blood_units"]},
    "dialysis": {"name": "Renal dialysis", "emergency": False, "items": ["iv_fluids", "gloves"]},
    "diabetes_care": {"name": "Diabetes care", "emergency": False, "items": ["insulin", "test_kits"]},
    "respiratory": {"name": "Respiratory / oxygen therapy", "emergency": False, "items": ["oxygen"]},
    "paediatrics": {"name": "Paediatrics", "emergency": False, "items": ["antibiotics", "iv_fluids"]},
    "vaccination": {"name": "Vaccination", "emergency": False, "items": ["vaccines"]},
    "mental_health": {"name": "Mental health", "emergency": False, "items": []},
}

ITEMS = {
    "oxygen": {"name": "Oxygen cylinders", "unit": "cylinders", "storage": "ambient"},
    "iv_fluids": {"name": "IV fluids (1L)", "unit": "bags", "storage": "ambient"},
    "insulin": {"name": "Insulin", "unit": "vials", "storage": "cold_chain"},
    "oxytocin": {"name": "Oxytocin", "unit": "ampoules", "storage": "cold_chain"},
    "vaccines": {"name": "Vaccines (multi-dose)", "unit": "vials", "storage": "cold_chain"},
    "antibiotics": {"name": "Antibiotics (amoxicillin)", "unit": "packs", "storage": "ambient"},
    "gloves": {"name": "Examination gloves", "unit": "boxes", "storage": "ambient"},
    "test_kits": {"name": "Rapid test kits", "unit": "kits", "storage": "ambient"},
    "blood_units": {"name": "Blood units (O-neg)", "unit": "units", "storage": "blood_bank"},
}

TIERS = {
    "primary": "Primary care centre",
    "general": "General hospital",
    "specialist": "Specialist hospital",
}

LOCATIONS = [
    {"id": "north", "name": "Northfield estate", "x_km": 14.0, "y_km": 26.0},
    {"id": "centre", "name": "City centre", "x_km": 20.0, "y_km": 15.0},
    {"id": "east", "name": "Eastbank riverside", "x_km": 34.0, "y_km": 17.0},
    {"id": "south", "name": "Southmoor", "x_km": 18.0, "y_km": 3.0},
    {"id": "west", "name": "Westbrook villages", "x_km": 3.0, "y_km": 12.0},
]

EMERGENCY_MESSAGE = (
    "Emergencies are not routed by CareRoute. Call 999 now or go to the nearest Emergency Department (A&E)."
)
