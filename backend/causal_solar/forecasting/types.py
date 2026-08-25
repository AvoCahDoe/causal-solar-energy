"""Shared forecasting types (no torch dependency)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class ForecastResult:
    model_name: str
    feature_set: str
    metrics: dict[str, float]
    y_true: Any
    y_pred: Any
    test_index: Any
    model: Any
