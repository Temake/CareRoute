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

Setup and deployment instructions will be added as the app is built.
