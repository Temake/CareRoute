# CareRoute

Healthcare resource intelligence and coordination platform — 10Alytics Global Hackathon 2026, Health Track (Team 254).

CareRoute turns regional healthcare pressure analysis into facility-level action: matching patients to facilities that are actually ready, redistributing essential supplies before procuring new stock, and carrying referral information securely between providers.

> **Data notice:** Official challenge data is simulated (real country attributes, fictional regions and values). Facility, stock and referral data in `data/demo/` is synthetic. No result in this repo is an observed real-world outcome.

## Repository layout

| Path | Contents | Owner |
|---|---|---|
| `data/raw/` | Official challenge CSVs, unmodified | Analytics |
| `analytics/notebooks/` | Validation, EDA, statistical modelling, pressure & resilience | Aduragbemi |
| `analytics/src/` | Reusable Python used by notebooks | Aduragbemi |
| `analytics/outputs/` | Exported metric tables consumed by the app (see `docs/metric_contract.md`) | Aduragbemi |
| `data/demo/` | Synthetic facility, inventory and referral data | Engineering / Data eng |
| `api/` | FastAPI backend | Engineering |
| `web/` | Next.js frontend | Engineering |
| `docs/` | PRD, addendum, contracts, data dictionary | All |

## Contributing

1. Branch from `main`: `feat/<area>-<short-name>` (e.g. `feat/analytics-pressure`).
2. Commit small, push, open a pull request; one teammate reviews before merge.
3. Never commit `.env` files, credentials or real patient data.

## Local setup

Requires Python 3.12+ and Node 20+.

```bash
# API
cd api
python -m venv .venv && source .venv/Scripts/activate      # macOS/Linux: .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                                        # omit DATABASE_URL to use local SQLite
python -m seed.generate_demo                                # regenerate synthetic demo CSVs (deterministic)
python -m pipeline.load --reset                             # validate → quarantine → load analytics + demo data
uvicorn app.main:app --reload --port 8000                   # docs at http://localhost:8000/docs
pytest

# Web
cd web
cp .env.example .env.local
npm install && npm run dev                                  # http://localhost:3000
```

The loader rebases demo timestamps and expiry dates to load time so freshness states (recent / ageing / unverified) are reproducible. Invalid rows are quarantined with a reason; see `GET /api/data-quality`.

## Deployment (Vercel + Neon)

Two Vercel projects from this repo:

| Project | Root directory | Environment variables |
|---|---|---|
| `careroute-api` (FastAPI, entrypoint `api/index.py`) | `api` | `DATABASE_URL` (Neon **pooled** connection string), `CORS_ORIGINS` (web URL), `CORS_ORIGIN_REGEX` (optional, preview URLs) |
| `careroute-web` (Next.js) | `web` | `NEXT_PUBLIC_API_URL` (API URL) |

The database is seeded from a local machine: set `DATABASE_URL` in `api/.env` to the Neon URL and run `python -m pipeline.load --reset` (uses Postgres `COPY`, ~1 min). The API never writes analytics data at runtime.
