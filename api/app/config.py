import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

ROOT = Path(__file__).resolve().parents[2]
ANALYTICS_DIR = ROOT / "analytics" / "outputs"
DEMO_DIR = ROOT / "data" / "demo"


def _db_url() -> str:
    url = os.getenv("DATABASE_URL", f"sqlite:///{ROOT / 'api' / 'careroute.db'}")
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


DATABASE_URL = _db_url()
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
CORS_ORIGIN_REGEX = os.getenv("CORS_ORIGIN_REGEX") or None

DEMO_SYSTEM_ID = 9
FRESH_HOURS = 24
STALE_HOURS = 72
NEAR_EXPIRY_DAYS = 30

DATA_LABELS = {
    "analytics": "Simulated scenario data (official Health Track dataset) — not observed real-world performance.",
    "demo": "Synthetic demo data — fictional facilities, stock and patients.",
}
