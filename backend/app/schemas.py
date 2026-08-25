"""Pydantic response schemas."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class TrainRequest(BaseModel):
    start: str = "2022-06-01"
    end: str = "2023-12-31"
    seed: int = 42
    lstm_epochs: int = 8
    force_data: bool = False
    sites: list[dict[str, Any]] | None = None
    models: list[str] | None = None


class ExperimentRequest(BaseModel):
    confounding: float = Field(1.0, ge=0.0, le=2.0)
    seed: int = 42
    estimator: Literal[
        "regression_adjustment",
        "ipw",
        "doubly_robust",
        "t_learner",
        "x_learner",
        "causal_forest",
    ] = "doubly_robust"
    regime: str | None = None


class WhatIfRequest(BaseModel):
    cloud_cover: float = Field(50.0, ge=0.0, le=100.0)
    ghi: float = Field(400.0, ge=0.0)
    temp: float = Field(20.0)
    hour: float = Field(12.0, ge=0.0, le=23.0)


class HealthResponse(BaseModel):
    status: str
    cuda: bool
    gpu_name: str | None = None
    has_results: bool
    last_trained_at: str | None = None
    train_status: str | None = None
    deploy_mode: str = "local"
    train_enabled: bool = True
