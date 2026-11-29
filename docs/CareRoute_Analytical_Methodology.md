# CareRoute | Analytical methodology
**10Alytics Global Hackathon 2026 • Matched Team 254 • 29 November 2026**

Technical supporting report | Analytics integration commit `d66eb69`

## 1. Executive summary
CareRoute combines regional healthcare intelligence with a proposed operational application for facility matching, referral continuity and resource planning. The analytical engine covers 32 countries, 212 fictional healthcare regions and 2018–2024. It transforms simulated indicators into transparent pressure and recovery scores, identifies priority regions and compares resource allocation policies. The application-facing package contains nine exports; 36 of 36 integration checks passed in Notebook 06. These checks establish internal consistency, not clinical validity or deployed application readiness.

| Headline finding | Result |
|---|---:|
| Mean pre-pandemic pressure (2018–2019) | 46.48 |
| Peak annual mean pressure (2022) | 78.01 |
| Mean pressure (2024) | 62.66 |
| Regions classified as fully recovered | 1 of 212 |
| Priority intervention regions | 71 of 212 (33.49%) |
| Workforce share of default illustrative budget | 49.39% |

## 2. Problem and solution
Patients may face uncertainty about which facility has the staff, equipment and capacity to provide a requested service. Fragmented referrals can also lead to repeated assessments and incomplete information transfer. Administrators need a defensible way to identify pressure and prioritize scarce resources. CareRoute proposes three connected workflows: facility matching based on readiness and proximity; authorized transfer of referral information; and strategic and operational resource intelligence. The regional analytics supports the third workflow directly and provides context for the others. Facility-level matching requires separate synthetic facility data, current readiness information and application logic; regional pressure is not a substitute for individual clinical assessment.

## 3. Dataset and scope
Five official source tables are retained in `data/raw/`: country, date, fact_health_performance, health_system and workforce. The simulated challenge data uses real country attributes but fictional regions and simulated healthcare values. Coverage includes 28 quarters (2018–2024), 5,936 healthcare performance rows, 1,484 workforce rows and a 1,484-row annual analytical panel. The application long-format table contains 80,136 observations across 18 metrics. Annual workforce and spending measures retain annual granularity; quarterly measures retain quarter identifiers. Regional population is converted from thousands to persons for application export. Burnout is an index in points, not a percentage, despite the legacy metric identifier `burnout_rate`.

## 4. Data preparation and quality assurance
Notebook 01 profiles the source tables, checks primary and foreign keys, granularity, country-system consistency, numerical ranges and pandemic phase consistency. Processed data is kept separately from the unchanged official CSVs. Annual analytical panels align quarterly performance with annual workforce information to avoid treating repeated annual values as independent quarterly workforce observations. Nine processed datasets were committed, together with the quality audit reports. Exact missing-value treatment and aggregation rules for every variable should be read from Notebook 01 before external replication; this report does not infer undocumented imputation rules.

## 5. Exploratory data analysis
Notebook 02 examines ICU occupancy, emergency department (ED) four-hour compliance, elective waiting, respiratory illness, spending, workforce vacancies and burnout, disease trends and country/income-group comparisons. It produces 27 CSV summaries and supporting charts. Comparisons include UK/EU benchmarks and pandemic/recovery trajectories. The headline pressure trend below is derived from the later composite index, rather than a single EDA indicator.

| Year | Mean HRPI | High or critical regions |
|---|---:|---:|
| 2018 | 45.22 | 31 |
| 2019 | 47.74 | 42 |
| 2020 | 66.06 | 146 |
| 2021 | 76.27 | 202 |
| 2022 | 78.01 | 208 |
| 2023 | 70.35 | 175 |
| 2024 | 62.66 | 117 |

## 6. Advanced statistical modelling
Notebook 03 uses Pearson and Spearman correlations, adjusted associations, variance inflation factor diagnostics, pooled regression, fixed effects regression, robustness comparisons and false discovery rate (FDR) screening. Three outcomes are examined with 1,484 observations each. The exact fixed effects specification and covariance estimator are not independently confirmed in this report; consult the notebook before interpreting coefficients as specific within-region or within-period effects.

| Outcome | Pooled R² | Fixed effects R² | FE-only R² | Partial R² |
|---|---:|---:|---:|---:|
| ICU occupancy | 0.4991 | 0.8938 | 0.8919 | 0.0177 |
| ED performance | 0.5163 | 0.9672 | 0.9650 | 0.0651 |
| Elective waiting | 0.4404 | 0.8464 | 0.8403 | 0.0384 |

Most fixed effects model fit is attributable to the fixed effects rather than the added predictors. These are in-sample results, not forecast accuracy. Three relationships were directionally consistent and nominally significant in both specifications: bed density with ICU occupancy (pooled coefficient −0.4250; FE −2.2183), cancer incidence with ICU occupancy (+0.0062; +0.0325), and cancer incidence with ED performance (+0.0110; +0.0323). None of these three survived FDR correction. Across 33 outcome–predictor tests, three FE associations survived FDR: ED/bed density (adjusted p=0.00000331), ED/spending (0.003588), and elective waiting/spending (0.000362). None passed the combined strict screening rule. Consequently, no definitive causal driver is established. Workforce recommendations come from the index and policy framework, not a demonstrated causal treatment effect.

## 7. Predictive modelling and evaluation
The pipeline compares selected models against a persistence benchmark using historical validation and a 2024 held-out test. Persistence uses prior observed performance as the prediction. Each outcome has 212 regional test predictions; the export contains 636 rows. The precise training and validation cutoffs and feature list should be verified in Notebook 03 before independent model reproduction.

| Outcome / selected model | MAE | RMSE | Benchmark RMSE | Improvement |
|---|---:|---:|---:|---:|
| ICU / Ridge | 2.5517 | 3.0643 | 2.5912 | −18.26% |
| ED / Persistence | 2.5347 | 3.0232 | 3.0232 | 0.00% |
| Elective / Ridge | 1.0641 | 1.3188 | 1.5103 | 12.68% |

Improvement = 100 × (benchmark RMSE − model RMSE) / benchmark RMSE. MAE and RMSE use the outcome's own units (percentage points for ICU/ED and weeks for elective waiting). Only elective waiting improves on persistence in the final test. ICU ridge underperforms; persistence should be considered as the safer benchmark for further evaluation. The ED model retains persistence. The saved bundle and two individual ridge artifacts are in `analytics/models/`. The exported predictions are historical held-out tests, not future forecasts. No prediction intervals were estimated.

## 8. Healthcare Resource Pressure Index (HRPI)
HRPI is a 0–100 composite of ten normalized indicators grouped into four equally averaged within-dimension components. Higher scores mean greater pressure. Reference bounds are fixed using the 2018–2019 period, with direction reversed for indicators where lower values imply greater pressure. For reference bounds L and U, the standard directional scaling is 100 × (x − L)/(U − L) for higher-is-worse indicators and 100 × (U − x)/(U − L) for lower-is-worse indicators, bounded to [0,100]. The precise original percentile selection has not been independently verified from source code; the observed bounds below are authoritative for this run.

| Indicator | Worse direction | Lower bound | Upper bound | Weight |
|---|---|---:|---:|---:|
| ICU occupancy % | Higher | 60.40125 | 80.64625 | 40% / 3 |
| ED four-hour compliance % | Lower | 67.16125 | 88.525 | 40% / 3 |
| Elective waiting weeks | Higher | 6.0 | 12.77125 | 40% / 3 |
| Vacancy rate % | Higher | 4.4 | 11.285 | 15% |
| Burnout index | Higher | 52.5 | 66.27 | 15% |
| Beds per 1,000 | Lower | 0.543375 | 12.39625 | 20% / 3 |
| Doctors per 1,000 | Lower | 0.1315 | 4.8685 | 20% / 3 |
| Nurses per 1,000 | Lower | 0.9445 | 17.698 | 20% / 3 |
| Excess mortality per 100k | Higher | −3.52125 | 3.19625 | 5% |
| 30-day readmission % | Higher | 10.775 | 16.21375 | 5% |

**HRPI = 0.40 O + 0.30 W + 0.20 R + 0.10 H**, where O is operational pressure (first three indicators), W is workforce pressure (next two), R is resource scarcity (next three) and H is health outcome pressure (last two). The weights emphasize operational and workforce capacity as a policy design choice, not empirically estimated clinical importance. All 1,484 scores reconcile exactly from the four dimensions in the supplied verification. In 2024, 25 regions are critical, 92 high, 92 elevated, 3 moderate and none low. Full pressure-band boundaries should be checked in Notebook 04; the strategic threshold of 60 is verified separately.

## 9. Healthcare Resilience and Recovery Index (HRRI)
For each region, B is mean HRPI in 2018–2019, P is its maximum annual HRPI in 2020–2022, and C is 2024 HRPI. Pandemic shock = P − B; pressure reduction = P − C; remaining recovery gap = C − B. For shock ≥ 1 index point, raw recovery rate = 100 × (P − C)/(P − B). HRRI is the raw rate clipped to [0,100]. A smaller shock is excluded from ratio scoring to prevent instability. Classification evaluates return to baseline first, then eligibility, then the raw rate.

| Recovery class | Rule in order | Regions |
|---|---|---:|
| Fully recovered | C ≤ B | 1 |
| No material initial shock | P − B < 1, not fully recovered | 0 |
| Further deterioration | Raw rate < 0% | 0 |
| Limited recovery | 0% to <25% | 22 |
| Partial recovery | 25% to <75% | 167 |
| Advanced recovery | 75% to <100% | 22 |

Average regional HRRI is 51.31. The separate application `recovery.csv` uses metric-specific 2019 baselines and acute-period values, not this composite regional calculation; ED compliance is oriented as 100 minus compliance for that export. Do not mix the two recovery concepts.

## 10. Strategic priority segmentation
Notebook 04 combines current pressure and recovery using policy thresholds of HRPI ≥ 60 and HRRI ≥ 50. Regions without a scored HRRI have separate high/lower-pressure unscored categories (none in the observed segment distribution).

| Strategic segment | Pressure | Recovery | Regions |
|---|---|---|---:|
| Priority intervention | ≥60 | <50 | 71 |
| Structural pressure | ≥60 | ≥50 | 46 |
| Recovery monitoring | <60 | <50 | 28 |
| Lower pressure – stronger recovery | <60 | ≥50 | 67 |

These thresholds are decision rules and not clinical standards. Classification creates a transparent shortlist for allocation; regions outside the shortlist may still require support.

## 11. Intervention recommendation framework
The dominant pressure dimension is mapped to a proposed intervention category. The following counts apply to the 71 priority regions, not all regions. Recommendations are rule-based planning suggestions requiring expert review.

| Dominant dimension / intervention | Regions | Share |
|---|---:|---:|
| Workforce / recruitment and retention | 34 | 47.89% |
| Operational / patient flow and capacity | 15 | 21.13% |
| Resource scarcity / infrastructure investment | 14 | 19.72% |
| Health outcomes / quality and clinical review | 8 | 11.27% |

## 12. Resource allocation methodology
Notebook 05 ranks eligible regions using an Allocation Priority Score (APS). Recovery deficit RD = 100 − HRRI. Normalized recovery gap NRG = 100 × positive remaining gap / maximum positive gap in the scoring pool (zero if that maximum is zero). APS = 0.50 HRPI + 0.30 RD + 0.20 NRG. Rank is descending, with system ID as tie-breaker. The weights reflect selected planning priorities and may partly double-count recovery information.

For budget B, N eligible regions, equal share e and region score APSᵢ, allocation Aᵢ = Be/N + B(1−e) × APSᵢ / sum(APS). The default uses 1,000 illustrative resource units, 71 eligible regions and e=0.30. Each receives an equal base of approximately 4.23 units plus its priority share. Equal-only allocation is 14.08 units per region. These are hypothetical units, not actual currency, staffing or equipment quantities. The framework is a budget-constrained allocation heuristic, not a proven outcome-maximizing optimization.

| Default intervention category | Budget share |
|---|---:|
| Workforce | 49.39% |
| Patient flow | 20.48% |
| Infrastructure | 19.29% |
| Clinical quality | 10.84% |

## 13. Sensitivity and robustness
| HRPI alternative | Spearman rank correlation | Top 25 retained |
|---|---:|---:|
| Equal weights | 0.9585 | 68% |
| Operational focus | 0.9777 | 84% |
| Workforce focus | 0.9778 | 92% |
| Resource focus | 0.9537 | 56% |
| 1st–99th percentile normalization | 0.9924 | 88% |

Overall ranking stability is strong, but individual top-priority selections can change substantially. The resource-focused scenario retains only 56% of the original top 25. Clipping can obscure severity differences beyond reference bounds, especially where many values saturate at 100.

| Allocation scenario (equal/priority) | Min units | Max units | Weighted priority | Workforce share |
|---|---:|---:|---:|---:|
| Equal (100/0) | 14.08 | 14.08 | 68.75 | 47.89% |
| Equity-focused (70/30) | 13.30 | 15.23 | 69.02 | 48.53% |
| Balanced (50/50) | 12.78 | 15.99 | 69.19 | 48.96% |
| Default (30/70) | 12.26 | 16.75 | 69.37 | 49.39% |
| Fully priority (0/100) | 11.48 | 17.89 | 69.64 | 50.03% |

All scenarios reconcile to 1,000 units within floating-point tolerance. The default trades a higher minimum allocation for a modest reduction in allocation-weighted priority compared with fully priority-based allocation. Equal shares are not equivalent to population-adjusted equity.

## 14. Application integration and reproducibility
The six notebooks run in sequence from `analytics/notebooks/`, with inputs in `data/raw/`, intermediate datasets in `data/processed/`, reports in `analytics/reports/`, model artifacts in `analytics/models/` and application exports in `analytics/outputs/`. Notebook 06 invokes `analytics/src/extend_application_exports.py` before final validation. The metric contract addendum in `docs/metric_contract.md` documents extended schemas. The correction commit is `d66eb69` on `feat/analytics-integration` (PR #1: https://github.com/Temake/CareRoute/pull/1).

| Export | Records | Purpose |
|---|---:|---|
| regions.csv | 212 | Region metadata |
| regional_metrics.csv | 80,136 | Long-format historical metrics |
| pressure_scores.csv | 1,484 | 54 columns; 10 scores, 4 dimensions, weights and contributions |
| recovery.csv | 1,060 | Metric-level recovery |
| regional_intelligence.csv | 212 | Composite regional intelligence |
| resource_allocation.csv | 71 | Default policy recommendations |
| allocation_scenarios.csv | 355 | Five scenario allocations |
| forecast.csv | 636 | 20 columns; historical held-out evaluation |
| findings.json | 5 | Executive findings and caveats |

Original pressure export columns are preserved in order, including `components_available` (legacy five-component count); use `total_components_available` for all ten. Dimension and indicator contributions each reconstruct HRPI. Forecast lower/upper bounds are blank, `is_future_forecast` is false, and prediction type is `historical_held_out_test`. The forecast MAE is outcome-level, not a regional error estimate. Display actual vs predicted 2024, not future outlook.

Validation results: 10/10 healthcare index checks; 10/10 allocation checks; 36/36 final integration checks. Notebook 06 was re-executed successfully after the corrections. Generated artifacts were committed and pushed; backend ingestion, deployment, reviewer approval and end-to-end application testing remain pending confirmation. Saved notebook local paths were sanitized and preliminary text-based credential scans found no matching patterns; this is not a comprehensive security audit.

## 15. Findings and strategic recommendations
Persistent pressure: mean 2024 HRPI is 16.18 points above the 2018–2019 baseline. Incomplete recovery: 167 regions have partial recovery, while only one returned to or improved beyond its composite baseline. Targeted intervention: 71 regions meet the high-pressure/weak-recovery rule. Workforce planning is the most common recommended intervention; its budget share stays near half across all five allocation scenarios. Prioritize verification of workforce and facility readiness data, then review patient flow, infrastructure and quality interventions with local decision-makers.

Recommended demonstration: United Kingdom Region 09 (system_id 9), a fictional region, has HRPI 81.91, HRRI 12.05, remaining recovery gap 39.21, APS 87.34, allocation rank 1 and 16.75 default resource units. Its recommended intervention is workforce recruitment and retention. Show the pressure breakdown, recovery gap and scenario comparison before transitioning to a synthetic facility-readiness/referral example. Do not imply that the regional data measures actual UK hospital conditions.

## 16. Assumptions, limitations and responsible use
The dataset is simulated; findings cannot be generalized to actual health systems without external validation. Reference bounds, weights and thresholds are analytical policy choices. Correlation and regression do not establish causation; no association meets the strict combined screening criteria. Forecast results are historical tests, with mixed benchmark performance and no uncertainty intervals. Resource allocations are hypothetical and do not quantify treatment effectiveness, costs or realized health gains. Facility routing requires independently validated service availability, timestamps, capacity and appropriate clinical triage; referrals require authorization, auditability and protection of patient data. Prototype capabilities must be described as proposed until verified in the deployed application.

Suggested future impact evaluation: measure suitable-facility match rate, time to identify a ready facility, avoidable repeat assessments, referral completeness, stockout frequency, capacity utilization and allocation equity. Establish baselines and compare against a controlled or prospective evaluation; no realized improvements are claimed here.

## 17. Conclusion and source register
CareRoute's analytical contribution is a reproducible, explainable framework linking simulated healthcare pressure and recovery to transparent intervention and allocation decisions. Its strongest evidence is internal reconciliation, scenario sensitivity and clear descriptive findings, supported by a modest elective-waiting forecasting improvement. Its operational value remains a hypothesis to test through safe application integration and real-world evaluation.

Source register (repository-relative): `analytics/notebooks/01–06` (sequential notebooks); `analytics/reports/Data_Quality_Audit/`; `analytics/reports/Exploratory_Analysis/`; `analytics/reports/Healthcare_Indices/01, 02, 05, 08–14` CSV reports; `analytics/reports/Statistical_Modelling/09, 11, 14, 15, 19, 20` CSV reports; `analytics/models/Resource_Allocation/05_Allocation_Sensitivity.csv` and `08_Allocation_Validation.csv`; `analytics/outputs/`; `docs/metric_contract.md`. This report is based on the supplied code excerpts, command outputs and verified commit logs, not an independent execution of the complete repository. The unverified implementation details flagged above should be checked against the notebook source before treating this as a complete replication specification.
