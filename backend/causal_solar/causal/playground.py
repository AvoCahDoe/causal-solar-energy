"""Fast playground experiments on committed sample data (no retrain)."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from causal_solar.causal.estimators import (
    COVARIATE_COLS,
    causal_forest,
    doubly_robust_ate,
    hte_by_regime,
    ipw_ate,
    propensity_scores,
    regression_adjustment,
    t_learner,
    x_learner,
)

ESTIMATORS = {
    "regression_adjustment": regression_adjustment,
    "ipw": lambda df: ipw_ate(df, e=propensity_scores(df)),
    "doubly_robust": doubly_robust_ate,
    "t_learner": t_learner,
    "x_learner": x_learner,
    "causal_forest": causal_forest,
}


def _sample_path() -> Path:
    import os

    if os.environ.get("PROJECT_ROOT"):
        root = Path(os.environ["PROJECT_ROOT"])
    else:
        root = Path(__file__).resolve().parents[3]
    return root / "artifacts" / "results" / "causal_sample.json"


def load_sample() -> pd.DataFrame:
    path = _sample_path()
    if not path.exists():
        raise FileNotFoundError(f"Sample data not found: {path}")
    rows = json.loads(path.read_text(encoding="utf-8"))
    return pd.DataFrame(rows)


def resample_treatment(df: pd.DataFrame, confounding: float, seed: int) -> pd.DataFrame:
    """Re-assign T with scaled confounding strength (0 = random, 2 = strong)."""
    out = df.copy()
    regime_boost = {
        "clear": -0.8,
        "cloudy": 0.4,
        "variable": 1.0,
        "extreme": 0.3,
    }
    logit = (
        -0.2
        + out["weather_regime"].map(regime_boost).astype(float) * confounding
        + 0.015 * (out["cloud_cover"] - 40) * confounding
        + 0.002 * out["ghi_roll_std_6"] * confounding
    )
    prop = 1 / (1 + np.exp(-logit))
    rng = np.random.default_rng(seed)
    t = (rng.random(len(out)) < prop).astype(int)
    out["T"] = t
    out["Y"] = np.where(t == 1, out["y1"].values, out["y0"].values)
    return out


def run_experiment(
    confounding: float = 1.0,
    seed: int = 42,
    estimator: str = "doubly_robust",
    regime: str | None = None,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    df = load_sample()
    if regime and regime != "all":
        df = df[df["weather_regime"] == regime].reset_index(drop=True)
    if len(df) < 50:
        raise ValueError(f"Too few rows after filter ({len(df)})")

    df = resample_treatment(df, confounding=confounding, seed=seed)
    ate_true = float(df["tau_true"].mean())

    fn = ESTIMATORS.get(estimator)
    if fn is None:
        raise ValueError(f"Unknown estimator: {estimator}")

    result = fn(df)
    ate = float(result["ate"])
    tau = result.get("tau")
    if tau is not None:
        hte = hte_by_regime(df, np.asarray(tau).ravel())
    else:
        hte = hte_by_regime(df, df["tau_true"].values)

    return {
        "ate": ate,
        "ate_true": ate_true,
        "abs_bias": abs(ate - ate_true),
        "estimator": estimator,
        "confounding": confounding,
        "seed": seed,
        "regime_filter": regime or "all",
        "n": len(df),
        "treatment_rate": float(df["T"].mean()),
        "hte": hte,
        "runtime_ms": int((time.perf_counter() - t0) * 1000),
    }


def _classify_regime(cloud_cover: float, ghi: float, ghi_std: float = 30.0) -> str:
    if cloud_cover < 25 and ghi_std < 40:
        return "clear"
    if cloud_cover >= 85 or ghi_std >= 80:
        return "extreme"
    if ghi_std >= 40:
        return "variable"
    return "cloudy"


def run_whatif(
    cloud_cover: float,
    ghi: float,
    temp: float,
    hour: float,
) -> dict[str, Any]:
    df = load_sample()
    regime = _classify_regime(cloud_cover, ghi)

    # Nearest-neighbor style lookup in sample
    sub = df.copy()
    sub["dist"] = (
        (sub["cloud_cover"] - cloud_cover) ** 2
        + (sub["ghi"] - ghi) ** 2 / 1000
        + (sub["temp"] - temp) ** 2
        + (sub["sin_hour"] - np.sin(2 * np.pi * hour / 24)) ** 2
    )
    nearest = sub.nsmallest(80, "dist")
    tau_est = float(nearest["tau_true"].mean())
    regime_rows = df[df["weather_regime"] == regime]
    tau_regime = float(regime_rows["tau_true"].mean()) if len(regime_rows) else tau_est

    helps = tau_est < 0
    return {
        "regime": regime,
        "tau_est": round(tau_est, 2),
        "tau_regime_mean": round(tau_regime, 2),
        "cloud_cover": cloud_cover,
        "ghi": ghi,
        "temp": temp,
        "hour": hour,
        "interpretation": (
            f"Under {regime} conditions, advanced weather features are expected to "
            f"{'reduce' if helps else 'increase'} forecast error by ~{abs(tau_est):.1f} percentage points."
        ),
    }
