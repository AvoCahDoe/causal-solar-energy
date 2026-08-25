"""End-to-end training pipeline: data → forecast → causal → robustness → artifacts."""

from __future__ import annotations

import json
import threading
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

import numpy as np
import pandas as pd
import torch

from causal_solar.causal.estimators import build_causal_frame, run_all_estimators
from causal_solar.data.fetch import (
    ADVANCED_FEATURES,
    BASIC_FEATURES,
    DEFAULT_SITES,
    load_or_build_dataset,
)
from causal_solar.data.regimes import label_regimes, regime_summary
from causal_solar.evaluation import run_robustness
from causal_solar.forecasting.models import best_result, train_forecasters


def _root() -> Path:
    import os

    if os.environ.get("PROJECT_ROOT"):
        return Path(os.environ["PROJECT_ROOT"]).resolve()
    # backend/causal_solar/train_pipeline.py → repo root
    return Path(__file__).resolve().parents[2]


def artifacts_dir() -> Path:
    d = _root() / "artifacts" / "results"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _atomic_write_json(path: Path, payload: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, indent=2, default=_json_default), encoding="utf-8")
    tmp.replace(path)


def _json_default(obj: Any):
    if isinstance(obj, (np.floating, np.float32, np.float64)):
        return float(obj)
    if isinstance(obj, (np.integer, np.int32, np.int64)):
        return int(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    if isinstance(obj, (datetime, pd.Timestamp)):
        return str(obj)
    raise TypeError(f"Not serializable: {type(obj)}")


# ---------------------------------------------------------------------------
# Train job state (in-process)
# ---------------------------------------------------------------------------

_lock = threading.Lock()
_state: dict[str, Any] = {
    "status": "idle",
    "progress": 0,
    "message": "Idle",
    "logs": [],
    "started_at": None,
    "finished_at": None,
    "error": None,
}


def get_train_status() -> dict[str, Any]:
    with _lock:
        return dict(_state)


def _set(**kwargs):
    with _lock:
        _state.update(kwargs)
        if "message" in kwargs:
            _state["logs"] = (_state.get("logs") or [])[-80:] + [
                f"{datetime.now(timezone.utc).isoformat()}  {kwargs['message']}"
            ]


def _progress(pct: int | None, message: str):
    payload = {"message": message}
    if pct is not None:
        payload["progress"] = int(pct)
    _set(**payload)


DAG = {
    "nodes": [
        {"id": "weather_regime", "label": "Weather regime"},
        {"id": "historical", "label": "Historical conditions"},
        {"id": "treatment", "label": "Treatment T\n(advanced weather)"},
        {"id": "outcome", "label": "Forecast error Y"},
        {"id": "site", "label": "PV installation"},
    ],
    "edges": [
        {"from": "weather_regime", "to": "treatment"},
        {"from": "weather_regime", "to": "outcome"},
        {"from": "historical", "to": "treatment"},
        {"from": "historical", "to": "outcome"},
        {"from": "treatment", "to": "outcome"},
        {"from": "site", "to": "outcome"},
        {"from": "site", "to": "treatment"},
    ],
}


def run_pipeline(
    start: str = "2022-06-01",
    end: str = "2023-12-31",
    sites: list[dict] | None = None,
    seed: int = 42,
    lstm_epochs: int = 8,
    models: list[str] | None = None,
    force_data: bool = False,
) -> dict[str, Any]:
    """Full pipeline; writes JSON artifacts and returns summary paths."""
    sites = sites or DEFAULT_SITES[:3]  # default 3 sites for speed
    models = models or ["random_forest", "lightgbm", "xgboost", "lstm"]

    _set(
        status="running",
        progress=0,
        message="Starting pipeline",
        started_at=datetime.now(timezone.utc).isoformat(),
        finished_at=None,
        error=None,
        logs=[],
    )

    try:
        _progress(2, f"CUDA available: {torch.cuda.is_available()}")
        if torch.cuda.is_available():
            _progress(3, f"GPU: {torch.cuda.get_device_name(0)}")

        df = load_or_build_dataset(
            start=start,
            end=end,
            sites=sites,
            force=force_data,
            progress_cb=_progress,
        )
        _progress(52, "Labeling weather regimes")
        df = label_regimes(df)
        regimes = regime_summary(df)

        _progress(55, "Training basic-feature forecasters")
        basic_results = train_forecasters(
            df,
            BASIC_FEATURES,
            feature_set="basic",
            models=models,
            lstm_epochs=lstm_epochs,
            progress_cb=_progress,
        )
        _progress(68, "Training advanced-feature forecasters")
        advanced_results = train_forecasters(
            df,
            ADVANCED_FEATURES,
            feature_set="advanced",
            models=models,
            lstm_epochs=lstm_epochs,
            progress_cb=_progress,
        )

        basic_best = best_result(basic_results, prefer="lightgbm")
        advanced_best = best_result(advanced_results, prefer="lightgbm")

        forecasting_payload = {
            "basic": [
                {"model": r.model_name, "feature_set": r.feature_set, **r.metrics}
                for r in basic_results
            ],
            "advanced": [
                {"model": r.model_name, "feature_set": r.feature_set, **r.metrics}
                for r in advanced_results
            ],
            "selected": {
                "basic": basic_best.model_name,
                "advanced": advanced_best.model_name,
            },
        }

        _progress(78, "Building semi-synthetic causal dataset")
        causal_df = build_causal_frame(df, basic_best, advanced_best, seed=seed)

        _progress(82, "Running causal estimators")
        causal_out = run_all_estimators(causal_df, progress_cb=_progress)

        _progress(90, "Robustness suite")
        robustness = run_robustness(causal_df, progress_cb=_progress)

        # Sample series for sparklines
        sample_n = min(168, len(causal_df))
        sample = causal_df.head(sample_n)
        predictions_sample = {
            "timestamps": sample["time"].astype(str).tolist(),
            "power": sample["power_kw"].astype(float).tolist(),
            "y0": sample["y0"].astype(float).tolist(),
            "y1": sample["y1"].astype(float).tolist(),
            "Y": sample["Y"].astype(float).tolist(),
            "T": sample["T"].astype(int).tolist(),
            "regime": sample["weather_regime"].tolist(),
            "tau_true": sample["tau_true"].astype(float).tolist(),
        }

        hte = {
            "causal_forest": causal_out["hte_causal_forest"],
            "ground_truth": causal_out["hte_true"],
            "regimes": regimes,
        }

        summary = {
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "cuda": torch.cuda.is_available(),
            "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
            "data": {
                "start": start,
                "end": end,
                "sites": [{"id": s["id"], "name": s["name"]} for s in sites],
                "n_rows": int(len(df)),
                "n_causal": int(len(causal_df)),
                "treatment_rate": float(causal_df["T"].mean()),
            },
            "true_ate": causal_out["true_ate"],
            "ate_table": causal_out["summary"],
            "research_question": (
                "What is the causal effect of incorporating advanced weather information "
                "on solar forecasting error, and does this effect vary across weather regimes?"
            ),
        }

        out = artifacts_dir()
        _atomic_write_json(out / "summary.json", summary)
        _atomic_write_json(out / "forecasting.json", forecasting_payload)
        _atomic_write_json(out / "hte.json", hte)
        _atomic_write_json(out / "robustness.json", robustness)
        _atomic_write_json(out / "dag.json", DAG)
        _atomic_write_json(out / "predictions_sample.json", predictions_sample)

        # Persist causal frame for optional re-analysis (parquet)
        causal_path = out / "causal_frame.parquet"
        causal_df.to_parquet(causal_path, index=False)

        _progress(100, "Pipeline complete")
        _set(status="completed", finished_at=datetime.now(timezone.utc).isoformat())
        return summary

    except Exception as exc:
        err = f"{exc}\n{traceback.format_exc()}"
        _set(status="failed", error=err, message=str(exc), finished_at=datetime.now(timezone.utc).isoformat())
        raise


def start_train_async(**kwargs) -> dict[str, Any]:
    status = get_train_status()
    if status.get("status") == "running":
        return {"ok": False, "message": "Training already running", "status": status}

    def _target():
        try:
            run_pipeline(**kwargs)
        except Exception:
            pass  # state already updated

    thread = threading.Thread(target=_target, daemon=True)
    thread.start()
    return {"ok": True, "message": "Training started", "status": get_train_status()}
