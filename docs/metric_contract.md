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

---

## Analytics Implementation Addendum

The CareRoute analytics pipeline extends the original draft
metric contract while preserving its existing required columns.

### Expanded pressure_scores.csv

Granularity: one row per healthcare region per year.

- Records: 1,484
- Columns: 54
- Coverage: 212 regions, 2018-2024
- Score range: 0-100
- Higher scores indicate greater healthcare pressure.

The original ten columns are retained in their original order
for backward compatibility.

#### Complete indicator scores and weights

| Indicator column | Weight |
|---|---:|
| icu_score | 0.40 / 3 |
| ed_score | 0.40 / 3 |
| elective_score | 0.40 / 3 |
| vacancy_score | 0.15 |
| burnout_score | 0.15 |
| beds_score | 0.20 / 3 |
| doctors_score | 0.20 / 3 |
| nurses_score | 0.20 / 3 |
| excess_mortality_score | 0.05 |
| readmission_score | 0.05 |

All ten indicator scores are normalized and oriented so
that higher values represent greater pressure.

Each indicator includes two additional fields:

- <indicator_column>_weight
- <indicator_column>_contribution

Contribution = normalized indicator score x indicator weight.

#### Pressure dimensions

| Dimension column | Weight |
|---|---:|
| operational_pressure | 0.40 |
| workforce_pressure | 0.30 |
| resource_scarcity | 0.20 |
| health_outcome_pressure | 0.10 |

Each dimension includes:

- <dimension_column>_weight
- <dimension_column>_contribution

The composite pressure index is calculated as:

HRPI = 0.40 * operational_pressure
     + 0.30 * workforce_pressure
     + 0.20 * resource_scarcity
     + 0.10 * health_outcome_pressure

The pressure index can also be reconstructed by summing
all ten weighted indicator contributions.

#### Additional explanatory fields

| Column | Description |
|---|---|
| pressure_level | Healthcare pressure classification |
| dominant_pressure | Dominant pressure dimension |
| total_components_available | Available indicators out of ten |
| dimensions_available | Available dimensions out of four |
| reconstructed_pressure_index | HRPI reconstructed from dimensions |
| reconstructed_indicator_index | HRPI reconstructed from indicators |
| reconciliation_error | Difference between reconstructed and original HRPI |

The original components_available field continues to
represent availability of the original five components.

Use total_components_available for the complete
ten-indicator framework.

All 1,484 pressure index records reconcile successfully.
Maximum observed dimension reconciliation error: 0.0.

### forecast.csv

Granularity: one row per healthcare region, metric and
evaluation period.

- Records: 636
- Columns: 20
- Regions: 212
- Metrics: 3
- Evaluation period: 2024

The original eight forecast contract columns are retained
as the first eight columns.

| Column | Description |
|---|---|
| system_id | Official healthcare region identifier |
| metric | Standardized regional metric identifier |
| period | Evaluation year |
| predicted | Model prediction |
| lower | Prediction interval lower bound, unavailable |
| upper | Prediction interval upper bound, unavailable |
| model | Selected forecasting model |
| mae | Overall held-out MAE for the selected metric/model |
| country_id | Official country identifier |
| actual | Actual simulated evaluation value |
| benchmark_prediction | Persistence benchmark prediction |
| forecast_error | Actual minus predicted |
| rmse | Overall held-out root mean squared error |
| r_squared | Overall held-out R-squared |
| benchmark_rmse | Persistence benchmark RMSE |
| rmse_improvement_pct | RMSE improvement relative to benchmark |
| prediction_type | historical_held_out_test |
| scenario_flag | simulated |
| is_future_forecast | False |
| interval_available | False |

#### Forecasting evaluation results

| Metric | Selected model | MAE | RMSE improvement |
|---|---|---:|---:|
| icu_occupancy | Ridge Regression | 2.5517 | -18.26% |
| ed_4h_pct | Persistence Benchmark | 2.5347 | 0.00% |
| elective_wait_median | Ridge Regression | 1.0641 | 12.68% |

The ICU occupancy model underperformed the persistence
benchmark during final held-out evaluation.

ED performance retained the persistence benchmark.

The elective waiting model outperformed the benchmark.

#### Important application display requirements

The forecast records are historical held-out predictions,
not future projections.

Prediction intervals were not estimated. The lower and
upper fields are intentionally empty and must not be
interpreted as zero.

Recommended visualization: Actual vs Predicted (2024).

The results are based on simulated challenge data and
must not be presented as validated clinical forecasts.

### Reproducibility

Extended exports are generated by:

analytics/src/extend_application_exports.py

The script is automatically executed within:

analytics/notebooks/06_Application_Integration_and_Export.ipynb

Run notebooks 01-06 sequentially to reproduce the
analytical pipeline and application exports.

### Final validation

- Nine application exports generated.
- 1,484 HRPI records reconciled.
- Ten normalized pressure indicators.
- Four weighted pressure dimensions.
- 636 historical held-out predictions.
- 36/36 application integration checks passed.

Application-level ingestion and end-to-end functionality
remain subject to engineering verification.
