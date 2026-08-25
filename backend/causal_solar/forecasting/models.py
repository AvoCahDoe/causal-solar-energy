"""Tree-based and LSTM solar power forecasters."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.model_selection import train_test_split

try:
    import lightgbm as lgb
except ImportError:  # pragma: no cover
    lgb = None

try:
    import xgboost as xgb
except ImportError:  # pragma: no cover
    xgb = None

from causal_solar.forecasting.types import ForecastResult

try:
    import torch
    import torch.nn as nn
    from torch.utils.data import DataLoader, TensorDataset

    TORCH_AVAILABLE = True
except ImportError:
    torch = None  # type: ignore
    nn = None  # type: ignore
    TensorDataset = None  # type: ignore
    DataLoader = None  # type: ignore
    TORCH_AVAILABLE = False


def _mape(y_true: np.ndarray, y_pred: np.ndarray, eps: float = 1.0) -> float:
    denom = np.maximum(np.abs(y_true), eps)
    return float(np.mean(np.abs(y_true - y_pred) / denom) * 100)


def _metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    return {
        "mae": float(mean_absolute_error(y_true, y_pred)),
        "rmse": float(np.sqrt(mean_squared_error(y_true, y_pred))),
        "mape_pct": _mape(y_true, y_pred),
    }


if TORCH_AVAILABLE:

    class LSTMForecaster(nn.Module):
        def __init__(self, n_features: int, hidden: int = 64, layers: int = 2, dropout: float = 0.1):
            super().__init__()
            self.lstm = nn.LSTM(
                input_size=n_features,
                hidden_size=hidden,
                num_layers=layers,
                batch_first=True,
                dropout=dropout if layers > 1 else 0.0,
            )
            self.head = nn.Sequential(nn.Linear(hidden, 32), nn.ReLU(), nn.Linear(32, 1))

        def forward(self, x: torch.Tensor) -> torch.Tensor:
            out, _ = self.lstm(x)
            return self.head(out[:, -1, :]).squeeze(-1)

    def _device() -> torch.device:
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")

    def train_lstm(
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_test: np.ndarray,
        epochs: int = 12,
        batch_size: int = 512,
        lr: float = 1e-3,
    ) -> tuple[LSTMForecaster, np.ndarray]:
        device = _device()
        model = LSTMForecaster(X_train.shape[1]).to(device)
        opt = torch.optim.Adam(model.parameters(), lr=lr)
        loss_fn = nn.MSELoss()

        xt = torch.tensor(X_train, dtype=torch.float32).unsqueeze(1)
        yt = torch.tensor(y_train, dtype=torch.float32)
        loader = DataLoader(TensorDataset(xt, yt), batch_size=batch_size, shuffle=True)

        model.train()
        for _ in range(epochs):
            for xb, yb in loader:
                xb, yb = xb.to(device), yb.to(device)
                opt.zero_grad()
                pred = model(xb)
                loss = loss_fn(pred, yb)
                loss.backward()
                opt.step()

        model.eval()
        with torch.no_grad():
            xtest = torch.tensor(X_test, dtype=torch.float32).unsqueeze(1).to(device)
            preds = model(xtest).cpu().numpy()
        return model, preds

else:

    def train_lstm(*_args, **_kwargs):
        raise RuntimeError("torch is required for LSTM training")


def _fit_trees(name: str, X_train, y_train, X_test):
    if name == "random_forest":
        model = RandomForestRegressor(
            n_estimators=120,
            max_depth=16,
            min_samples_leaf=5,
            n_jobs=-1,
            random_state=42,
        )
        model.fit(X_train, y_train)
        return model, model.predict(X_test)

    if name == "lightgbm":
        if lgb is None:
            raise RuntimeError("lightgbm not installed")
        model = lgb.LGBMRegressor(
            n_estimators=300,
            learning_rate=0.05,
            num_leaves=63,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42,
            verbosity=-1,
        )
        model.fit(X_train, y_train)
        return model, model.predict(X_test)

    if name == "xgboost":
        if xgb is None:
            raise RuntimeError("xgboost not installed")
        tree_method = "hist"
        device = "cuda" if TORCH_AVAILABLE and torch.cuda.is_available() else "cpu"
        model = xgb.XGBRegressor(
            n_estimators=300,
            learning_rate=0.05,
            max_depth=8,
            subsample=0.8,
            colsample_bytree=0.8,
            tree_method=tree_method,
            device=device,
            random_state=42,
            n_jobs=-1,
        )
        model.fit(X_train, y_train)
        return model, model.predict(X_test)

    raise ValueError(name)


def train_forecasters(
    df: pd.DataFrame,
    feature_cols: list[str],
    feature_set: str,
    models: list[str] | None = None,
    test_size: float = 0.25,
    lstm_epochs: int = 12,
    progress_cb=None,
) -> list[ForecastResult]:
    """Train requested models on a feature set; return metrics + holdout preds."""
    models = models or ["random_forest", "lightgbm", "xgboost", "lstm"]
    X = df[feature_cols].astype(float).values
    y = df["power_kw"].astype(float).values
    idx = np.arange(len(df))

    X_train, X_test, y_train, y_test, idx_train, idx_test = train_test_split(
        X, y, idx, test_size=test_size, shuffle=False
    )

    results: list[ForecastResult] = []
    for i, name in enumerate(models):
        if progress_cb:
            progress_cb(
                None,
                f"Training {name} ({feature_set}) [{i + 1}/{len(models)}]",
            )
        if name == "lstm":
            model, y_pred = train_lstm(X_train, y_train, X_test, epochs=lstm_epochs)
        else:
            model, y_pred = _fit_trees(name, X_train, y_train, X_test)

        y_pred = np.clip(y_pred, 0, None)
        results.append(
            ForecastResult(
                model_name=name,
                feature_set=feature_set,
                metrics=_metrics(y_test, y_pred),
                y_true=y_test,
                y_pred=y_pred,
                test_index=idx_test,
                model=model,
            )
        )
    return results


def best_result(results: list[ForecastResult], prefer: str = "lightgbm") -> ForecastResult:
    preferred = [r for r in results if r.model_name == prefer]
    pool = preferred or results
    return min(pool, key=lambda r: r.metrics["mae"])
