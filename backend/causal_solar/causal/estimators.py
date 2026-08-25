"""Semi-synthetic causal construction + classical and Causal ML estimators."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingClassifier, GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.preprocessing import StandardScaler

from causal_solar.forecasting.models import ForecastResult


def ape_series(y_true: np.ndarray, y_pred: np.ndarray, eps: float = 1.0) -> np.ndarray:
    """Absolute percentage error (%)."""
    return np.abs(y_true - y_pred) / np.maximum(np.abs(y_true), eps) * 100.0


def build_causal_frame(
    df: pd.DataFrame,
    basic_result: ForecastResult,
    advanced_result: ForecastResult,
    seed: int = 42,
) -> pd.DataFrame:
    """
    Align holdout predictions into potential outcomes and assign confounded treatment.

    Y(0)/Y(1) = APE under basic/advanced feature forecasters.
    P(T=1|X) rises in cloudy/variable regimes (confounding).
    """
    # Use intersection of test indices if lengths differ
    idx = basic_result.test_index
    assert len(idx) == len(advanced_result.test_index)
    assert np.array_equal(idx, advanced_result.test_index)

    sub = df.iloc[idx].copy().reset_index(drop=True)
    y0 = ape_series(basic_result.y_true, basic_result.y_pred)
    y1 = ape_series(advanced_result.y_true, advanced_result.y_pred)

    sub["y0"] = y0
    sub["y1"] = y1
    sub["tau_true"] = y1 - y0  # negative => advanced helps

    # Propensity depends on regime + cloud + variability
    regime_boost = {
        "clear": -0.8,
        "cloudy": 0.4,
        "variable": 1.0,
        "extreme": 0.3,
    }
    logit = (
        -0.2
        + sub["weather_regime"].map(regime_boost).astype(float)
        + 0.015 * (sub["cloud_cover"] - 40)
        + 0.002 * sub["ghi_roll_std_6"]
    )
    prop = 1 / (1 + np.exp(-logit))
    rng = np.random.default_rng(seed)
    t = (rng.random(len(sub)) < prop).astype(int)

    sub["propensity_true"] = prop
    sub["T"] = t
    sub["Y"] = np.where(t == 1, y1, y0)
    return sub


COVARIATE_COLS = [
    "temp",
    "humidity",
    "wind",
    "cloud_cover",
    "ghi",
    "clearsky_index",
    "ghi_roll_std_6",
    "sin_hour",
    "cos_hour",
    "sin_doy",
    "cos_doy",
    "power_lag_1",
    "power_lag_24",
    "regime_code",
]


def _X(df: pd.DataFrame) -> np.ndarray:
    return df[COVARIATE_COLS].astype(float).values


# ---------------------------------------------------------------------------
# Classical estimators
# ---------------------------------------------------------------------------


def regression_adjustment(df: pd.DataFrame) -> dict[str, float]:
    X = _X(df)
    T = df["T"].values
    Y = df["Y"].values
    XT = np.column_stack([T, X])
    model = Ridge(alpha=1.0)
    model.fit(XT, Y)
    # ATE ≈ coefficient on T under linear adjustment
    ate = float(model.coef_[0])
    # Also compute prediction-based ATE
    X1 = np.column_stack([np.ones(len(df)), X])
    X0 = np.column_stack([np.zeros(len(df)), X])
    ate_pred = float(np.mean(model.predict(X1) - model.predict(X0)))
    return {"ate": ate_pred, "ate_coef": ate, "method": "regression_adjustment"}


def propensity_scores(df: pd.DataFrame) -> np.ndarray:
    X = _X(df)
    T = df["T"].values
    scaler = StandardScaler()
    Xs = scaler.fit_transform(X)
    clf = LogisticRegression(max_iter=1000)
    clf.fit(Xs, T)
    return clf.predict_proba(Xs)[:, 1]


def ipw_ate(df: pd.DataFrame, e: np.ndarray | None = None, clip: float = 0.05) -> dict[str, float]:
    if e is None:
        e = propensity_scores(df)
    e = np.clip(e, clip, 1 - clip)
    T = df["T"].values.astype(float)
    Y = df["Y"].values.astype(float)
    ate = float(np.mean(T * Y / e - (1 - T) * Y / (1 - e)))
    return {"ate": ate, "method": "ipw", "propensity_mean": float(np.mean(e))}


def doubly_robust_ate(df: pd.DataFrame, clip: float = 0.05) -> dict[str, float]:
    X = _X(df)
    T = df["T"].values
    Y = df["Y"].values
    e = np.clip(propensity_scores(df), clip, 1 - clip)

    m1 = GradientBoostingRegressor(random_state=42)
    m0 = GradientBoostingRegressor(random_state=42)
    m1.fit(X[T == 1], Y[T == 1])
    m0.fit(X[T == 0], Y[T == 0])
    mu1 = m1.predict(X)
    mu0 = m0.predict(X)

    dr = (
        mu1
        - mu0
        + T * (Y - mu1) / e
        - (1 - T) * (Y - mu0) / (1 - e)
    )
    return {"ate": float(np.mean(dr)), "method": "doubly_robust"}


# ---------------------------------------------------------------------------
# Meta-learners
# ---------------------------------------------------------------------------


def s_learner(df: pd.DataFrame) -> dict[str, Any]:
    X = _X(df)
    T = df["T"].values
    Y = df["Y"].values
    model = GradientBoostingRegressor(random_state=42)
    model.fit(np.column_stack([X, T]), Y)
    mu1 = model.predict(np.column_stack([X, np.ones(len(df))]))
    mu0 = model.predict(np.column_stack([X, np.zeros(len(df))]))
    tau = mu1 - mu0
    return {"ate": float(np.mean(tau)), "tau": tau, "method": "s_learner"}


def t_learner(df: pd.DataFrame) -> dict[str, Any]:
    X = _X(df)
    T = df["T"].values
    Y = df["Y"].values
    m1 = GradientBoostingRegressor(random_state=42)
    m0 = GradientBoostingRegressor(random_state=42)
    m1.fit(X[T == 1], Y[T == 1])
    m0.fit(X[T == 0], Y[T == 0])
    tau = m1.predict(X) - m0.predict(X)
    return {"ate": float(np.mean(tau)), "tau": tau, "method": "t_learner"}


def x_learner(df: pd.DataFrame) -> dict[str, Any]:
    X = _X(df)
    T = df["T"].values
    Y = df["Y"].values
    m1 = GradientBoostingRegressor(random_state=42)
    m0 = GradientBoostingRegressor(random_state=42)
    m1.fit(X[T == 1], Y[T == 1])
    m0.fit(X[T == 0], Y[T == 0])

    d1 = Y[T == 1] - m0.predict(X[T == 1])
    d0 = m1.predict(X[T == 0]) - Y[T == 0]
    tau1 = GradientBoostingRegressor(random_state=42)
    tau0 = GradientBoostingRegressor(random_state=42)
    tau1.fit(X[T == 1], d1)
    tau0.fit(X[T == 0], d0)

    e = propensity_scores(df)
    tau = e * tau0.predict(X) + (1 - e) * tau1.predict(X)
    return {"ate": float(np.mean(tau)), "tau": tau, "method": "x_learner"}


def causal_forest(df: pd.DataFrame) -> dict[str, Any]:
    """EconML CausalForestDML; falls back to T-learner if EconML unavailable."""
    try:
        from econml.dml import CausalForestDML
    except Exception:
        out = t_learner(df)
        out["method"] = "causal_forest_fallback_t"
        return out

    X = _X(df)
    T = df["T"].values.astype(int)
    Y = df["Y"].values.astype(float)
    est = CausalForestDML(
        model_y=RandomForestRegressor(n_estimators=80, min_samples_leaf=10, n_jobs=-1, random_state=42),
        model_t=LogisticRegression(max_iter=500),
        discrete_treatment=True,
        n_estimators=120,
        min_samples_leaf=20,
        max_depth=8,
        random_state=42,
    )
    est.fit(Y, T, X=X, W=None)
    tau = est.effect(X)
    return {"ate": float(np.mean(tau)), "tau": np.asarray(tau).ravel(), "method": "causal_forest", "estimator": est}


def hte_by_regime(df: pd.DataFrame, tau: np.ndarray) -> list[dict[str, Any]]:
    rows = []
    for regime in ("clear", "cloudy", "variable", "extreme"):
        mask = df["weather_regime"].values == regime
        if mask.sum() == 0:
            continue
        true = df.loc[mask, "tau_true"].values
        est = tau[mask]
        rows.append(
            {
                "regime": regime,
                "n": int(mask.sum()),
                "ate_est": float(np.mean(est)),
                "ate_true": float(np.mean(true)),
                "pehe": float(np.sqrt(np.mean((est - true) ** 2))),
            }
        )
    return rows


def run_all_estimators(df: pd.DataFrame, progress_cb=None) -> dict[str, Any]:
    if progress_cb:
        progress_cb(None, "Classical: regression / IPW / DR")
    e = propensity_scores(df)
    classical = [
        regression_adjustment(df),
        ipw_ate(df, e=e),
        doubly_robust_ate(df),
    ]

    if progress_cb:
        progress_cb(None, "Meta-learners: S / T / X")
    s = s_learner(df)
    t = t_learner(df)
    x = x_learner(df)

    if progress_cb:
        progress_cb(None, "Causal Forest")
    cf = causal_forest(df)

    true_ate = float(df["tau_true"].mean())
    meta = [s, t, x, cf]

    summary = []
    for item in classical + [{k: v for k, v in m.items() if k != "tau" and k != "estimator"} for m in meta]:
        summary.append(
            {
                "method": item["method"],
                "ate": item["ate"],
                "ate_true": true_ate,
                "abs_bias": abs(item["ate"] - true_ate),
            }
        )

    return {
        "true_ate": true_ate,
        "summary": summary,
        "propensity": e,
        "s_learner": s,
        "t_learner": t,
        "x_learner": x,
        "causal_forest": cf,
        "hte_causal_forest": hte_by_regime(df, cf["tau"]),
        "hte_true": hte_by_regime(df, df["tau_true"].values),
    }
