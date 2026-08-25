"""FastAPI entrypoint for Causal Solar."""

from __future__ import annotations

import os
import sys
from pathlib import Path

try:
    import torch
except ImportError:
    torch = None  # type: ignore

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# Ensure backend/ is on path
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.deps import read_json, results_dir
from app.schemas import ExperimentRequest, HealthResponse, TrainRequest, WhatIfRequest
from causal_solar.causal.playground import run_experiment, run_whatif

DEPLOY_MODE = os.environ.get("DEPLOY_MODE", "local")
TRAIN_ENABLED = DEPLOY_MODE != "cloud"

app = FastAPI(
    title="CausalSolar API",
    description="Causal ML for weather information impact on solar forecasting",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _require(name: str):
    data = read_json(name)
    if data is None:
        raise HTTPException(
            status_code=404,
            detail=f"Results '{name}' not found. Run POST /train first.",
        )
    return data


@app.get("/health", response_model=HealthResponse)
def health():
    summary = read_json("summary.json")
    train = {"status": "idle"}
    if TRAIN_ENABLED:
        from causal_solar.train_pipeline import get_train_status

        train = get_train_status()
    return HealthResponse(
        status="ok",
        cuda=bool(torch and torch.cuda.is_available()),
        gpu_name=torch.cuda.get_device_name(0) if torch and torch.cuda.is_available() else None,
        has_results=summary is not None,
        last_trained_at=(summary or {}).get("trained_at"),
        train_status=train.get("status"),
        deploy_mode=DEPLOY_MODE,
        train_enabled=TRAIN_ENABLED,
    )


@app.get("/results/summary")
def results_summary():
    return _require("summary.json")


@app.get("/results/hte")
def results_hte():
    return _require("hte.json")


@app.get("/results/forecasting")
def results_forecasting():
    return _require("forecasting.json")


@app.get("/results/robustness")
def results_robustness():
    return _require("robustness.json")


@app.get("/results/dag")
def results_dag():
    return _require("dag.json")


@app.get("/predictions/sample")
def predictions_sample():
    return _require("predictions_sample.json")


@app.post("/experiment")
def experiment(req: ExperimentRequest):
    try:
        return run_experiment(
            confounding=req.confounding,
            seed=req.seed,
            estimator=req.estimator,
            regime=req.regime,
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@app.post("/whatif")
def whatif(req: WhatIfRequest):
    try:
        return run_whatif(
            cloud_cover=req.cloud_cover,
            ghi=req.ghi,
            temp=req.temp,
            hour=req.hour,
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@app.post("/train")
def train(req: TrainRequest):
    if not TRAIN_ENABLED:
        raise HTTPException(
            status_code=503,
            detail="Full GPU training is disabled in cloud mode. Use POST /experiment or clone locally.",
        )
    from causal_solar.train_pipeline import start_train_async

    kwargs = req.model_dump(exclude_none=True)
    return start_train_async(**kwargs)


@app.get("/train/status")
def train_status():
    if not TRAIN_ENABLED:
        return {"status": "disabled", "progress": 0, "message": "Training disabled in cloud mode"}
    from causal_solar.train_pipeline import get_train_status

    return get_train_status()


@app.get("/")
def root():
    return {
        "name": "CausalSolar",
        "docs": "/docs",
        "health": "/health",
        "playground": "/experiment",
    }


def main():
    import uvicorn

    port = int(os.environ.get("PORT", "8001"))
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        reload=False,
        app_dir=str(BACKEND_ROOT),
    )


if __name__ == "__main__":
    main()
