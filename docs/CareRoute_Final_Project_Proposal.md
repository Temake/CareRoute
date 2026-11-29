# CareRoute

## Healthcare intelligence and resource coordination

Final project proposal • Version 2.0 • Team review edition
10Alytics Global Hackathon 2026 | Health Track | Matched Team 254 | 29 November 2026

## 1. Executive summary

CareRoute connects regional healthcare intelligence with practical facility-level coordination. Its purpose is to help health authorities identify persistent pressure, prioritize scarce resources, and support providers in matching patients to suitable facilities, transferring referral information securely and managing essential supplies. It is a decision-support tool, not a diagnostic or autonomous clinical system.

The completed analytical pipeline uses the official simulated challenge dataset across 32 countries, 212 fictional healthcare regions and 2018–2024. It produces explainable pressure and recovery indices, intervention priorities, resource allocation scenarios and historical predictive evaluation. The operational web application is being integrated; its functionality and public deployment remain subject to team verification.

| Evidence from the simulated scenario | Result |
| --- | --- |
| Mean pressure in 2024 versus 2018–2019 baseline | 62.66 versus 46.48 |
| High or critical pressure in 2024 | 117 of 212 regions |
| Priority intervention regions | 71 of 212 (33.49%) |
| Workforce intervention | 34 of 71 priority regions |
| Application export validation | 36/36 checks passed |

## 2. Problem and objectives

Fragmented service readiness, capacity and stock information can lead to avoidable journeys, congested facilities and unnecessary procurement. Missing referral records can force clinicians to reconstruct prior care or repeat tests unnecessarily. CareRoute addresses these coordination failures while preserving clinical judgement and human approval.

Objectives: improve service-fit visibility, identify pressure and recovery gaps, support transparent resource prioritization, preserve relevant referral information, and identify opportunities to reduce avoidable travel, stockouts and expiry waste. SDG 12 is the primary challenge alignment; SDG 3 is complementary. No real-world improvement has yet been measured.

## 3. Users and solution architecture

| User | Intended workflow |
| --- | --- |
| Patient / caregiver | Select required service; view eligible facilities ranked by readiness, capacity, distance and freshness. |
| Referring clinician | Capture timestamped observations, referral reason, allergies, investigations and prescribed versus administered medicines. |
| Receiving clinician | Authenticate, verify identity and retrieve authorized referral details; decide independently on further assessment. |
| Facility administrator / store officer | Monitor reported capacity, inventory, thresholds, expiry and demand; review potential transfers. |
| Health-system planner | Compare regional pressure, recovery, priorities and budget scenarios. |

### Two separate data layers

Regional intelligence: official challenge records → validated annual and quarterly measures → statistical analysis, HRPI/HRRI and allocation → nine CSV/JSON exports → application analytics. Facility operations: separately labelled synthetic facility, service, capacity, inventory and referral records → readiness filtering, referral workflow and stock decisions. Historical regional metrics must never be treated as live facility status or individual patient information.

### Technical approach

Python/Pandas and Jupyter provide reproducible regional analysis. The original PRD proposes Next.js/TypeScript, FastAPI/Python and PostgreSQL for the application. Actual deployed stack and integration status are to be confirmed by the engineering lead. Use a CSV/JSON-backed fallback if needed; Power BI is a conditional backup for analytical visualization, not an additional mandatory platform.

## 4. Data and analytical scope

The official dataset consists of country.csv, date.csv, health_system.csv, fact_health_performance.csv and workforce.csv. It contains 5,936 quarterly performance rows (28 quarters) and 1,484 annual workforce rows. The annual analytical panel contains 1,484 region-year observations. Country reference attributes are real; regional performance, workforce and spending values are simulated. Facility demo records are separate synthetic data.

The pipeline validates keys, joins, coverage, units, duplicates and country–system consistency. Annual workforce and spending must not be summed as quarterly observations. Rates and regional median waits require appropriate aggregation; country-first comparisons and population weighting must be explicitly distinguished.

## 5. Required analytical workstreams

| Health-track analysis area | Coverage in the analytical reports |
| --- | --- |
| Pandemic shock in acute care | ICU occupancy changes; quarterly ED four-hour performance; respiratory illness across phases. |
| Elective backlog and recovery | 2019–2021 comparison, change similarity, Nordic/German quarterly recovery, UK versus baseline and EU. |
| Health spending | UK/EU annual per-capita comparison and spending growth. |
| Workforce strain | Burnout trends, vacancy–burnout association, UK/EU vacancies and high-income recovery. |
| Long-running disease trends | Cardiovascular and diabetes trends by WHO region; cancer incidence by income group. |

The detailed EDA reports and charts are in analytics/reports/Exploratory_Analysis. These reports address the required topics; precise country-level findings should be taken from the corresponding CSVs rather than inferred from composite indices.

## 6. Explainable regional intelligence

### Healthcare Resource Pressure Index (HRPI)

Ten indicators are oriented so higher normalized scores mean greater pressure, scaled to 0–100 against a fixed 2018–2019 reference. Extreme scores are bounded. The four dimension averages are weighted as follows:

| Dimension | Weight | Indicators |
| --- | --- | --- |
| Operational pressure | 40% | ICU occupancy, inverted ED compliance, elective waits |
| Workforce pressure | 30% | Vacancy, burnout |
| Resource scarcity | 20% | Inverted bed, doctor and nurse density |
| Health outcome pressure | 10% | Excess mortality, readmission |

HRPI = 0.40 × operational + 0.30 × workforce + 0.20 × scarcity + 0.10 × outcomes. Each indicator has equal weight within its dimension. All 1,484 exported scores reconcile exactly using dimension contributions. Alternative weights produced Spearman rank correlations of approximately 0.954–0.978, but top-25 retention ranged from 56% to 92%; rankings near priority cutoffs are sensitive.

### Healthcare Resilience and Recovery Index (HRRI)

For each region, baseline = mean 2018–2019 HRPI; peak = maximum 2020–2022 HRPI. Recovery rate = 100 × (peak − 2024 HRPI)/(peak − baseline), when the initial shock is at least one index point. HRRI clips the rate to 0–100; remaining gap = 2024 HRPI − baseline. Full recovery takes precedence when the gap is nonpositive. Otherwise unscored, deterioration, limited (<25), partial (25–<75) and advanced (75–<100) categories are distinguished. Metric-specific recovery.csv separately uses the 2019 baseline and metric-specific acute values.

## 7. Strategic prioritization and allocation

| Segment | Rule (scored regions) | Regions |
| --- | --- | --- |
| Priority intervention | HRPI ≥60; HRRI <50 | 71 |
| Structural pressure | HRPI ≥60; HRRI ≥50 | 46 |
| Recovery monitoring | HRPI <60; HRRI <50 | 28 |
| Lower pressure / stronger recovery | HRPI <60; HRRI ≥50 | 67 |

Unscored recovery cases are handled separately. Intervention categories map the dominant pressure dimension to patient flow/capacity management, workforce recruitment/retention, infrastructure/resource investment, or quality improvement/clinical review. These rules are planning heuristics, not causal treatment effects.

Allocation priority score (APS) = 0.50 × HRPI + 0.30 × (100 − HRRI) + 0.20 × normalized positive recovery gap. The gap is normalized by the maximum positive gap among eligible regions; zero maximum yields zero. A hypothetical 1,000-unit budget is distributed across 71 priority regions. The default assigns 30% equally and 70% proportionally to APS; neither the weights nor split are proven optimal.

| Equal / priority split | Min–max units | Weighted priority |
| --- | --- | --- |
| 100 / 0 | 14.08–14.08 | 68.75 |
| 70 / 30 | 13.30–15.23 | 69.02 |
| 50 / 50 | 12.78–15.99 | 69.19 |
| 30 / 70 (default) | 12.26–16.75 | 69.37 |
| 0 / 100 | 11.48–17.89 | 69.64 |

All five scenarios reconcile to 1,000 units and pass 10/10 allocation checks. The default preserves a larger minimum allocation than fully priority-based distribution while approaching its weighted priority. Workforce receives 49.39% of the default budget. The units are not money, staff positions or physical inventory.

## 8. Statistical and predictive evidence

Correlation, adjusted associations, pooled regressions, fixed effects, multicollinearity and multiple-testing checks were evaluated. Three associations were nominally consistent across pooled and fixed-effects specifications, but none passed the combined strict screening criteria after false discovery rate adjustment. Fixed effects explain most in-sample fit; causal claims are not supported.

| 2024 held-out outcome | Selected model | MAE | RMSE improvement |
| --- | --- | --- | --- |
| ICU occupancy | Ridge | 2.55 | −18.26% |
| ED performance | Persistence | 2.53 | 0.00% |
| Elective waiting | Ridge | 1.06 | +12.68% |

Forecast export contains 636 historical test predictions; no future projections or estimated prediction intervals. ICU prediction underperformed persistence. Elective waiting performed better on the held-out test only.

## 9. Operational MVP and acceptance gates

| Module / requirement | Acceptance evidence required | Status at proposal |
| --- | --- | --- |
| Regional analytics and explainability | Ten components, four dimension contributions, reproducible exports | Completed analytically |
| Dashboard | Filters, trends, recovery, priorities, scenarios, source labels | Integration pending |
| Facility matching | Exclude unready/unavailable services; show ranking reasons and freshness; safe no-match state | To verify |
| Referral coordination | Authenticated access; identity check; opaque expiring/revocable token; no clinical data in QR | To verify; defer if unsafe |
| Inventory and supply | Timestamped stock, low/near-expiry flags; safe surplus and shortage constraints; human approval | To verify |
| Security and deployment | Role checks, access logs, encrypted transport, public synthetic demo, documented setup | To verify |

Do not route emergencies through routine facility ranking. Display appropriate emergency guidance. Stale data is unknown, not confirmed live availability. No automatic diagnosis, prescribing, referral acceptance, procurement or transfer. Referral data must be minimum necessary, with source and timestamps; clinicians determine whether tests must be repeated. Public maps must aggregate/suppress small counts. No real patient data is permitted in the public demo.

## 10. Impact measurement and scalability

Separate measured analytical results, synthetic prototype test results and hypothetical intervention effects. The regional allocation model is not a facility-level stock optimizer. The following operational metrics require separate synthetic test data or a governed pilot before claims can be made.

| Metric | Measurement approach |
| --- | --- |
| Appropriate facility match | Eligible searches / all searches; test rejection of stale or unavailable facilities. |
| Referral completeness and retrieval | Complete applicable fields / referrals; successful authorized retrievals / attempts. |
| Avoidable redirection and repeat tests | Measure failed journeys and prior valid results available before repeat orders; clinician review required. |
| Supply availability / waste | Stockouts and low-stock periods; near-expiry units; compare no-transfer baseline with feasible transfers. |
| Capacity and environment | Estimated admissions = beds × assumed general occupancy × days / length of stay; avoid equating ICU and general occupancy. Avoided trips × distance × documented emission factor, net of transfer transport. |

For redistribution, safe surplus = max(0, usable stock − safety reserve − expected demand); shortage = max(0, target − usable stock). Limit transfers by surplus, shortage, expiry, storage and transport. Compare low/base/high assumptions, not claimed savings. A future pilot requires facility partners, clinical governance, verified live inputs, privacy/security review and measured baseline outcomes.

## 11. Implementation and demonstration evidence

Six notebooks have been executed. Nine processed datasets, 91 analytical reports/charts and 11 model/resource allocation artifacts were committed, alongside the nine application exports below. The methodology and metric contract document the schema and reproducibility. Analytics branch: feat/analytics-integration; correction commit d66eb69; methodology commit 8bd1741; pull request #1.

| Application export | Records |
| --- | --- |
| regions.csv | 212 |
| regional_metrics.csv | 80,136 |
| pressure_scores.csv | 1,484 (54 columns) |
| recovery.csv | 1,060 |
| regional_intelligence.csv | 212 |
| resource_allocation.csv | 71 |
| allocation_scenarios.csv | 355 |
| forecast.csv | 636 (20 columns) |
| findings.json | 5 findings |

Recommended demonstration: United Kingdom Region 09 (system_id 9), a fictional region with HRPI 81.91, HRRI 12.05, remaining gap 39.21 and allocation priority 87.34 (rank 1). Default allocation is 16.75 hypothetical units; recommended intervention is workforce recruitment and retention. Show the pressure and recovery evidence first, then the allocation comparison, then only operational workflows verified by the team.

## 12. Team, submission and recommendation

Teminioluwa leads engineering, integration, deployment and final submission; Aduragbemi has completed the regional analytics and is preparing documentation, impact assessment and pitch. Silvia is the designated data engineering contributor; actual completed contributions must be confirmed before final credits. Joint review must confirm application and dashboard functionality, access controls and public links.

Submission plan: public GitHub repository (https://github.com/Temake/CareRoute), accessible application/dashboard link, impact assessment, PDF pitch of at most 12 slides, and demo video at most 10 MB (MP4/MOV/MKV). The administrator confirmed repository-link submission and team-lead submission; confirm exact portal fields and deadline before submitting. Separate ZIP is not planned unless required by the portal.

Board recommendation: prioritize the 71 high-pressure, low-recovery regions, review workforce needs first, and use the 30/70 scenario as a transparent starting policy subject to local capacity, equity and clinical review. Validate operational benefits in a pilot before scaling. CareRoute makes resource decisions explainable; it does not establish real-world clinical or environmental impact.

### Source documents and technical references

CareRoute PRD v1.0 (28 Nov 2026), §§1–20; Analytics, resource optimization & execution addendum (28 Nov 2026), §§1–6; CareRoute Analytical Methodology and metric contract; Notebook 03–06 reports and verified execution logs. This consolidated proposal updates the implementation status without replacing the original safety and acceptance requirements.
