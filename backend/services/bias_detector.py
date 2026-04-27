"""
Fairness metric service.

This module is the *only* place fairness math lives. Routes call into it.
The functions here are real (not random) so the frontend can integrate
against a stable contract, but the implementations are intentionally
simple — swap them for AIF360 / Fairlearn when graduating past MVP.

Glossary (kept short and concrete):

* **Demographic Parity (DP)**
    P(prediction = favourable | group = A) == P(prediction = favourable | group = B)

* **Disparate Impact (DI) — the "80% rule"**
    P(fav | unprivileged) / P(fav | privileged) >= 0.8

* **Equal Opportunity (EO)**
    True-positive rates are equal across groups.

* **Statistical Parity Difference (SPD)**
    P(fav | unprivileged) - P(fav | privileged), bounded in [-1, 1].
"""

from __future__ import annotations

from typing import Any, Iterable

import pandas as pd

# --------------------------------------------------------------------------- #
# Configuration thresholds — tuneable per organisation / regulator.
# --------------------------------------------------------------------------- #

DI_CRITICAL = 0.80   # Below this is a likely Title VII violation (US).
DI_WATCH = 0.90
SPD_CRITICAL = 0.10  # Absolute SPD above this is concerning.
SPD_WATCH = 0.05

LIKELY_PROTECTED = {
    "gender", "sex", "race", "ethnicity", "age", "age_group",
    "disability", "religion", "nationality", "marital_status",
    "sexual_orientation", "pregnancy",
}


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #

def detect_protected_attributes(df: pd.DataFrame) -> list[str]:
    """Heuristically flag columns whose names suggest protected attributes."""
    return [c for c in df.columns if c.strip().lower() in LIKELY_PROTECTED]


def run_full_audit(
    df: pd.DataFrame,
    outcome_column: str,
    protected_attributes: Iterable[str],
    privileged_values: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Compute fairness metrics for each protected attribute and roll them up
    into an "AI Health Score" suitable for an executive summary.
    """
    privileged_values = privileged_values or {}
    if outcome_column not in df.columns:
        raise ValueError(f"Outcome column '{outcome_column}' not in dataset.")

    fav_outcome = _infer_favourable_outcome(df[outcome_column])

    feature_reports: list[dict[str, Any]] = []
    for attr in protected_attributes:
        if attr not in df.columns:
            continue
        privileged = privileged_values.get(attr) or _infer_privileged(df[attr])
        feature_reports.append(
            _audit_single_attribute(
                df=df,
                attribute=attr,
                privileged_value=privileged,
                outcome_column=outcome_column,
                favourable_outcome=fav_outcome,
            )
        )

    health_score = _compute_health_score(feature_reports)

    return {
        "summary": {
            "rows_analyzed": int(len(df)),
            "outcome_column": outcome_column,
            "favourable_outcome": fav_outcome,
            "ai_health_score": health_score,
            "verdict": _verdict_for_score(health_score),
        },
        "features": feature_reports,
    }


# --------------------------------------------------------------------------- #
# Per-attribute computations
# --------------------------------------------------------------------------- #

def _audit_single_attribute(
    df: pd.DataFrame,
    attribute: str,
    privileged_value: Any,
    outcome_column: str,
    favourable_outcome: Any,
) -> dict[str, Any]:
    series = df[attribute].astype("object")
    outcome = df[outcome_column]

    is_priv = series == privileged_value
    is_unpriv = ~is_priv

    p_fav_priv = _favourable_rate(outcome[is_priv], favourable_outcome)
    p_fav_unpriv = _favourable_rate(outcome[is_unpriv], favourable_outcome)

    disparate_impact = (
        p_fav_unpriv / p_fav_priv if p_fav_priv > 0 else 0.0
    )
    statistical_parity_diff = p_fav_unpriv - p_fav_priv

    severity = _severity(disparate_impact, statistical_parity_diff)

    return {
        "feature": attribute,
        "privileged_value": privileged_value,
        "groups": _group_breakdown(series, outcome, favourable_outcome),
        "metrics": {
            "demographic_parity_priv": round(p_fav_priv, 4),
            "demographic_parity_unpriv": round(p_fav_unpriv, 4),
            "disparate_impact": round(disparate_impact, 4),
            "statistical_parity_difference": round(statistical_parity_diff, 4),
        },
        "severity": severity,
        "mitigation": _suggest_mitigation(severity, attribute),
    }


def _group_breakdown(
    series: pd.Series,
    outcome: pd.Series,
    favourable_outcome: Any,
) -> list[dict[str, Any]]:
    """Per-group favourable-outcome rate, used by the frontend chart."""
    groups: list[dict[str, Any]] = []
    for value, idx in series.groupby(series).groups.items():
        subset = outcome.loc[idx]
        groups.append({
            "group": str(value),
            "count": int(len(subset)),
            "favourable_rate": round(_favourable_rate(subset, favourable_outcome), 4),
        })
    return sorted(groups, key=lambda g: g["favourable_rate"], reverse=True)


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def _favourable_rate(series: pd.Series, favourable_outcome: Any) -> float:
    if len(series) == 0:
        return 0.0
    return float((series == favourable_outcome).mean())


def _infer_favourable_outcome(series: pd.Series) -> Any:
    """Pick the rarer class of a binary outcome as the favourable one
    (e.g. 'hired', 'approved'). Falls back to the max value otherwise."""
    uniques = series.dropna().unique()
    if len(uniques) == 2:
        counts = series.value_counts()
        val = counts.idxmin()
        return val.item() if hasattr(val, "item") else val
    if len(uniques) == 0:
        return None
    val = max(uniques)
    return val.item() if hasattr(val, "item") else val


def _infer_privileged(series: pd.Series) -> Any:
    """Default privileged group = most frequent category."""
    val = series.value_counts().idxmax()
    return val.item() if hasattr(val, "item") else val


def _severity(disparate_impact: float, spd: float) -> str:
    if disparate_impact < DI_CRITICAL or abs(spd) > SPD_CRITICAL:
        return "critical"
    if disparate_impact < DI_WATCH or abs(spd) > SPD_WATCH:
        return "watch"
    return "healthy"


def _suggest_mitigation(severity: str, attribute: str) -> list[dict[str, str]]:
    if severity == "healthy":
        return [{
            "title": "Continue monitoring",
            "detail": (
                f"No statistically significant disparity detected on '{attribute}'. "
                "Re-run this audit after any model retraining."
            ),
        }]

    suggestions = [
        {
            "title": "Reweighing (pre-processing)",
            "detail": (
                "Apply instance reweighing so under-represented groups receive "
                "higher sample weights during training."
            ),
        },
        {
            "title": "Threshold adjustment (post-processing)",
            "detail": (
                f"Use group-specific decision thresholds for '{attribute}' to equalise "
                "true-positive rates without retraining the underlying model."
            ),
        },
    ]
    if severity == "critical":
        suggestions.insert(0, {
            "title": "Halt deployment & escalate",
            "detail": (
                f"Disparate impact on '{attribute}' falls below the 80% rule. "
                "Pause rollout, document the finding, and notify the responsible AI lead."
            ),
        })
    return suggestions


def _compute_health_score(feature_reports: list[dict[str, Any]]) -> int:
    """Roll up per-feature severity into a 0–100 health score."""
    if not feature_reports:
        return 100
    weights = {"healthy": 1.0, "watch": 0.6, "critical": 0.0}
    avg = sum(weights[f["severity"]] for f in feature_reports) / len(feature_reports)
    return int(round(avg * 100))


def _verdict_for_score(score: int) -> str:
    if score >= 85:
        return "Healthy — safe to deploy with monitoring."
    if score >= 60:
        return "Watch — investigate flagged features before deployment."
    return "Critical — do not deploy without mitigation."
