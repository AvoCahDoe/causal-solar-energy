"""Statistical validation: bootstrap CIs, placebo, overlap, sensitivity, temporal split."""

from __future__ import annotations

from typing import Any, Callable

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

from causal_solar.causal.estimators import (
    COVARIATE_COLS,
    doubly_robust_ate,
    ipw_ate,
    propensity_scores,
    t_learner,
)


def bootstrap_ate(
    df: pd.DataFrame,
    estimator: Callable[[pd.DataFrame], dict],
    n_boot: int = 40,
    seed: int = 42,
) -> dict[str, float]:
    rng = np.random.default_rng(seed)
    estimates = []
    n = len(df)
    for _ in range(n_boot):
        idx = rng.integers(0, n, size=n)
        sample = df.iloc[idx].reset_index(drop=True)
        # Need both treatment arms
        if sample["T"].nunique() < 2:
            continue
        try:
            estimates.append(estimator(sample)["ate"])
        except Exception:
            continue
    arr = np.array(estimates)
    if len(arr) == 0:
        return {"mean": float("nan"), "ci_low": float("nan"), "ci_high": float("nan"), "n_boot": 0}
    return {
        "mean": float(np.mean(arr)),
        "ci_low": float(np.percentile(arr, 2.5)),
        "ci_high": float(np.percentile(arr, 97.5)),
        "std": float(np.std(arr)),
        "n_boot": int(len(arr)),
    }


def overlap_diagnostics(df: pd.DataFrame, e: np.ndarray | None = None) -> dict[str, Any]:
    if e is None:
        e = propensity_scores(df)
    treated = e[df["T"].values == 1]
    control = e[df["T"].values == 0]
    return {
        "propensity_mean": float(np.mean(e)),
        "propensity_std": float(np.std(e)),
        "treated_mean": float(np.mean(treated)) if len(treated) else None,
        "control_mean": float(np.mean(control)) if len(control) else None,
        "min": float(np.min(e)),
        "max": float(np.max(e)),
        "pct_outside_01_99": float(np.mean((e < 0.01) | (e > 0.99)) * 100),
        "pct_outside_05_95": float(np.mean((e < 0.05) | (e > 0.95)) * 100),
        "histogram": {
            "bins": np.linspace(0, 1, 11).tolist(),
            "treated": np.histogram(treated, bins=np.linspace(0, 1, 11))[0].tolist() if len(treated) else [],
            "control": np.histogram(control, bins=np.linspace(0, 1, 11))[0].tolist() if len(control) else [],
        },
    }


def placebo_test(df: pd.DataFrame, seed: int = 0) -> dict[str, float]:
    """Shuffle treatment; ATE should be near 0."""
    rng = np.random.default_rng(seed)
    shuffled = df.copy()
    shuffled["T"] = rng.permutation(shuffled["T"].values)
    ate = t_learner(shuffled)["ate"]
    return {"placebo_ate": float(ate), "passes": abs(ate) < 2.0}


def sensitivity_unobserved(
    df: pd.DataFrame,
    gamma_values: list[float] | None = None,
) -> list[dict[str, float]]:
    """
    Simple Rosenbaum-style sensitivity: reweight propensity by gamma factor
    and recompute IPW ATE. Large swing ⇒ sensitive to unobserved confounding.
    """
    gamma_values = gamma_values or [1.0, 1.25, 1.5, 2.0]
    e = propensity_scores(df)
    rows = []
    for g in gamma_values:
        # Inflate odds of treatment
        odds = e / (1 - e + 1e-9)
        e_g = (g * odds) / (1 + g * odds)
        ate = ipw_ate(df, e=e_g)["ate"]
        rows.append({"gamma": g, "ipw_ate": ate})
    return rows


def temporal_validation(df: pd.DataFrame) -> dict[str, Any]:
    """Split by time (first 70% train-like estimation, last 30% eval)."""
    ordered = df.sort_values("time").reset_index(drop=True)
    cut = int(len(ordered) * 0.7)
    train, test = ordered.iloc[:cut], ordered.iloc[cut:]
    if train["T"].nunique() < 2 or test["T"].nunique() < 2:
        return {"error": "Insufficient treatment variation in temporal split"}

    # Fit T-learner on early window, evaluate PEHE on late window
    from causal_solar.causal.estimators import _X
    from sklearn.ensemble import GradientBoostingRegressor

    Xtr, Ttr, Ytr = _X(train), train["T"].values, train["Y"].values
    Xte = _X(test)
    m1 = GradientBoostingRegressor(random_state=42)
    m0 = GradientBoostingRegressor(random_state=42)
    m1.fit(Xtr[Ttr == 1], Ytr[Ttr == 1])
    m0.fit(Xtr[Ttr == 0], Ytr[Ttr == 0])
    tau_hat = m1.predict(Xte) - m0.predict(Xte)
    tau_true = test["tau_true"].values
    return {
        "ate_est": float(np.mean(tau_hat)),
        "ate_true": float(np.mean(tau_true)),
        "pehe": float(np.sqrt(np.mean((tau_hat - tau_true) ** 2))),
        "n_train": len(train),
        "n_test": len(test),
    }


def pehe(tau_hat: np.ndarray, tau_true: np.ndarray) -> float:
    return float(np.sqrt(np.mean((tau_hat - tau_true) ** 2)))


def run_robustness(df: pd.DataFrame, progress_cb=None) -> dict[str, Any]:
    if progress_cb:
        progress_cb(None, "Overlap diagnostics")
    e = propensity_scores(df)
    overlap = overlap_diagnostics(df, e)

    if progress_cb:
        progress_cb(None, "Bootstrap CIs (DR + T-learner)")
    boot_dr = bootstrap_ate(df, doubly_robust_ate, n_boot=30)
    boot_t = bootstrap_ate(df, t_learner, n_boot=30)

    if progress_cb:
        progress_cb(None, "Placebo + sensitivity + temporal")
    placebo = placebo_test(df)
    sensitivity = sensitivity_unobserved(df)
    temporal = temporal_validation(df)

    return {
        "overlap": overlap,
        "bootstrap": {"doubly_robust": boot_dr, "t_learner": boot_t},
        "placebo": placebo,
        "sensitivity": sensitivity,
        "temporal": temporal,
        "true_ate": float(df["tau_true"].mean()),
    }
