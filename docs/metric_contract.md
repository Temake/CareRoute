# Metric export contract (DRAFT — confirm with Aduragbemi)

Files in `analytics/outputs/` that the API loads. CSV, UTF-8, comma-separated, header row, ISO dates. Rename columns to match the official data's IDs if they differ, but keep the shape.

## `regions.csv` — one row per health region
| column | type | notes |
|---|---|---|
| system_id | str | official health_system key |
| country_id | str | |
| region_name | str | fictional |
| country_name | str | |
| income_group | str | |
| population | int | nullable |

## `regional_metrics.csv` — long format, one row per region × period × metric
| column | type | notes |
|---|---|---|
| system_id | str | |
| country_id | str | |
| year | int | |
| quarter | int | 1–4; empty for annual metrics (workforce, spending) |
| metric | str | e.g. `icu_occupancy`, `ed_4h_pct`, `elective_wait_median`, `vacancy_rate`, `burnout_rate` |
| value | float | |
| unit | str | `%`, `weeks`, `per_capita_usd`, ... |
| source | str | source table name |
| scenario_flag | str | `simulated` |

## `pressure_scores.csv` — one row per region × year
| column | type | notes |
|---|---|---|
| system_id | str | |
| year | int | |
| icu_score, ed_score, elective_score, vacancy_score, burnout_score | float | 0–100, higher = worse |
| pressure_index | float | 0–100 |
| components_available | int | how many of 5 components were non-null |
| weighting | str | e.g. `equal` |

## `recovery.csv` — one row per region × metric
| column | type | notes |
|---|---|---|
| system_id | str | |
| metric | str | oriented so higher = worse |
| baseline_2019 | float | |
| acute_value | float | |
| acute_period | str | e.g. `2020Q4` |
| value_2024 | float | |
| recovery_fraction | float | empty when not applicable |
| status | str | `recovered`, `partial`, `overshoot`, `worsened`, `not_applicable` |

## Optional
- `forecast.csv` — if a validated model exists: system_id, metric, period, predicted, lower, upper, model, mae.
- `findings.json` — 3–5 executive findings `{id, title, value, unit, statement, caveat}` shown in the app.
