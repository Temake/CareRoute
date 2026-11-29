
from pathlib import Path
import pandas as pd
import numpy as np

# Repository paths
ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = ROOT / "analytics" / "outputs"
PROCESSED_DIR = ROOT / "data" / "processed"
REPORT_DIR = ROOT / "analytics" / "reports"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# =====================================================
# CORRECTION 1: EXPANDED HRPI EXPORT
# =====================================================

panel = pd.read_csv(
    PROCESSED_DIR / "healthcare_pressure_panel.csv"
)

pressure = pd.read_csv(
    OUTPUT_DIR / "pressure_scores.csv"
)

keys = ["system_id", "year"]

assert len(panel) == 1484
assert len(pressure) == 1484
assert not panel.duplicated(keys).any()
assert not pressure.duplicated(keys).any()

# Preserve the original application schema
indicator_mapping = {
    "score_icu_occupancy_pct": "icu_score",
    "score_ed_4hr_pct": "ed_score",
    "score_elective_wait_weeks": "elective_score",
    "score_vacancy_rate_pct": "vacancy_score",
    "score_burnout_index": "burnout_score",
    "score_beds_per_1000": "beds_score",
    "score_doctors_per_1000": "doctors_score",
    "score_nurses_per_1000": "nurses_score",
    "score_excess_mortality_per_100k": "excess_mortality_score",
    "score_readmission_30d_pct": "readmission_score"
}

dimension_mapping = {
    "Operational_Pressure": "operational_pressure",
    "Workforce_Pressure": "workforce_pressure",
    "Resource_Scarcity": "resource_scarcity",
    "Health_Outcome_Pressure": "health_outcome_pressure"
}

dimension_weights = {
    "operational_pressure": 0.40,
    "workforce_pressure": 0.30,
    "resource_scarcity": 0.20,
    "health_outcome_pressure": 0.10
}

indicator_weights = {
    "icu_score": 0.40 / 3,
    "ed_score": 0.40 / 3,
    "elective_score": 0.40 / 3,
    "vacancy_score": 0.30 / 2,
    "burnout_score": 0.30 / 2,
    "beds_score": 0.20 / 3,
    "doctors_score": 0.20 / 3,
    "nurses_score": 0.20 / 3,
    "excess_mortality_score": 0.10 / 2,
    "readmission_score": 0.10 / 2
}

source_columns = (
    keys
    + list(indicator_mapping)
    + list(dimension_mapping)
    + ["HRPI", "Pressure_Level", "Dominant_Pressure"]
)

detail = panel[source_columns].copy()

detail = detail.rename(
    columns={
        **indicator_mapping,
        **dimension_mapping,
        "HRPI": "source_hrpi",
        "Pressure_Level": "pressure_level",
        "Dominant_Pressure": "dominant_pressure"
    }
)

# Make script safe to rerun
original_columns = [
    "system_id",
    "year",
    "icu_score",
    "ed_score",
    "elective_score",
    "vacancy_score",
    "burnout_score",
    "pressure_index",
    "components_available",
    "weighting"
]

pressure = pressure[original_columns].copy()

expanded = pressure.merge(
    detail,
    on=keys,
    how="left",
    validate="one_to_one",
    suffixes=("", "_source")
)

# Verify existing components match their source values
for col in list(indicator_weights)[:5]:
    assert np.allclose(
        expanded[col],
        expanded[col + "_source"],
        rtol=0,
        atol=1e-8
    )

    expanded = expanded.drop(
        columns=[col + "_source"]
    )

# Dimension weights and contributions
for dimension, weight in dimension_weights.items():

    expanded[dimension + "_weight"] = weight

    expanded[dimension + "_contribution"] = (
        expanded[dimension] * weight
    )

# Individual indicator weights
for indicator, weight in indicator_weights.items():

    expanded[indicator + "_weight"] = weight

    expanded[indicator + "_contribution"] = (
        expanded[indicator] * weight
    )

expanded["total_components_available"] = (
    expanded[list(indicator_weights)]
    .notna()
    .sum(axis=1)
)

expanded["dimensions_available"] = (
    expanded[list(dimension_weights)]
    .notna()
    .sum(axis=1)
)

expanded["reconstructed_pressure_index"] = sum(
    expanded[d + "_contribution"]
    for d in dimension_weights
)

expanded["reconstructed_indicator_index"] = sum(
    expanded[i + "_contribution"]
    for i in indicator_weights
)

expanded["reconciliation_error"] = (
    expanded["reconstructed_pressure_index"]
    - expanded["pressure_index"]
)

# HRPI validation
assert expanded["total_components_available"].eq(10).all()
assert expanded["dimensions_available"].eq(4).all()

assert np.isclose(sum(dimension_weights.values()), 1)
assert np.isclose(sum(indicator_weights.values()), 1)

assert np.allclose(
    expanded["source_hrpi"],
    expanded["pressure_index"],
    rtol=0,
    atol=1e-8
)

assert np.allclose(
    expanded["reconstructed_pressure_index"],
    expanded["pressure_index"],
    rtol=0,
    atol=1e-8
)

assert np.allclose(
    expanded["reconstructed_indicator_index"],
    expanded["pressure_index"],
    rtol=0,
    atol=1e-8
)

expanded = expanded.drop(columns=["source_hrpi"])

# =====================================================
# CORRECTION 2: FORECAST EXPORT
# =====================================================

predictions = pd.read_csv(
    REPORT_DIR
    / "Statistical_Modelling"
    / "20_Regional_Forecast_Predictions.csv"
)

performance = pd.read_csv(
    REPORT_DIR
    / "Statistical_Modelling"
    / "19_Final_Forecast_Test_Performance.csv"
)

forecast = predictions.merge(
    performance,
    left_on=["Outcome", "Selected_Model", "year"],
    right_on=[
        "Outcome",
        "Selected_Model",
        "Evaluation_Year"
    ],
    how="left",
    validate="many_to_one"
)

metric_mapping = {
    "ICU Occupancy": "icu_occupancy",
    "ED Performance": "ed_4h_pct",
    "Elective Waiting": "elective_wait_median"
}

forecast["metric"] = forecast["Outcome"].map(
    metric_mapping
)

forecast["period"] = forecast["year"].astype(str)

forecast["lower"] = np.nan
forecast["upper"] = np.nan

forecast["prediction_type"] = "historical_held_out_test"
forecast["scenario_flag"] = "simulated"

forecast["is_future_forecast"] = False

forecast["interval_available"] = False

forecast = forecast.rename(
    columns={
        "Predicted": "predicted",
        "Selected_Model": "model",
        "MAE": "mae",
        "RMSE": "rmse",
        "R_Squared": "r_squared",
        "Actual": "actual",
        "Persistence_Prediction": "benchmark_prediction",
        "Benchmark_RMSE": "benchmark_rmse",
        "RMSE_Improvement_pct": "rmse_improvement_pct",
        "Forecast_Error": "forecast_error"
    }
)

forecast_columns = [
    "system_id",
    "metric",
    "period",
    "predicted",
    "lower",
    "upper",
    "model",
    "mae",
    "country_id",
    "actual",
    "benchmark_prediction",
    "forecast_error",
    "rmse",
    "r_squared",
    "benchmark_rmse",
    "rmse_improvement_pct",
    "prediction_type",
    "scenario_flag",
    "is_future_forecast",
    "interval_available"
]

forecast = forecast[forecast_columns].copy()

# Forecast validation
assert len(forecast) == 636
assert forecast["system_id"].nunique() == 212
assert forecast["metric"].nunique() == 3

assert not forecast.duplicated(
    ["system_id", "metric", "period"]
).any()

assert forecast[
    ["metric", "predicted", "actual", "model", "mae"]
].notna().all().all()

assert forecast["period"].eq("2024").all()
assert forecast["lower"].isna().all()
assert forecast["upper"].isna().all()

assert not forecast["is_future_forecast"].any()

# =====================================================
# WRITE VALIDATED EXPORTS
# =====================================================

expanded.to_csv(
    OUTPUT_DIR / "pressure_scores.csv",
    index=False
)

forecast.to_csv(
    OUTPUT_DIR / "forecast.csv",
    index=False
)

print("=" * 60)
print("CAREROUTE APPLICATION EXPORT CORRECTIONS")
print("=" * 60)

print("\nExpanded pressure_scores.csv")
print("Shape:", expanded.shape)
print("Indicators:", len(indicator_weights))
print("Dimensions:", len(dimension_weights))

print(
    "Maximum HRPI reconciliation error:",
    expanded["reconciliation_error"].abs().max()
)

print("\nNew forecast.csv")
print("Shape:", forecast.shape)
print("Regions:", forecast["system_id"].nunique())
print("Metrics:", forecast["metric"].nunique())

print(
    forecast.groupby(
        ["metric", "model", "period"]
    ).size()
)

print("\nPrediction intervals: Not estimated")
print("Prediction type: Historical held-out test")

print("\nALL EXPORT VALIDATION CHECKS PASSED")
print("Both application exports saved successfully.")
