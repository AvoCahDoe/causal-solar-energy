"""Weather regime labeling for heterogeneous treatment effects."""

from __future__ import annotations

import numpy as np
import pandas as pd

REGIMES = ("clear", "cloudy", "variable", "extreme")


def label_regimes(df: pd.DataFrame) -> pd.DataFrame:
    """
    Assign weather regimes from cloud cover and short-horizon GHI variability.

    - clear: low cloud, stable GHI
    - cloudy: high cloud, moderate variability
    - variable: high short-horizon GHI std (broken cloud)
    - extreme: very high cloud + high variability or low clearsky index
    """
    out = df.copy()
    cloud = out["cloud_cover"].astype(float)
    var = out["ghi_roll_std_6"].astype(float)
    csi = out["clearsky_index"].astype(float)

    # Percentile thresholds (data-adaptive)
    var_hi = np.nanpercentile(var, 70)
    var_vhi = np.nanpercentile(var, 90)
    cloud_hi = 60.0
    cloud_vhi = 85.0

    regime = np.full(len(out), "cloudy", dtype=object)

    clear_mask = (cloud < 25) & (var < var_hi) & (csi > 0.7)
    variable_mask = (var >= var_hi) & (var < var_vhi) & ~clear_mask
    extreme_mask = (cloud >= cloud_vhi) | ((var >= var_vhi) & (csi < 0.4)) | (cloud >= cloud_hi) & (var >= var_vhi)
    cloudy_mask = ~clear_mask & ~variable_mask & ~extreme_mask

    regime[clear_mask] = "clear"
    regime[variable_mask] = "variable"
    regime[extreme_mask] = "extreme"
    regime[cloudy_mask] = "cloudy"

    out["weather_regime"] = regime
    # Numeric encoding for models
    mapping = {r: i for i, r in enumerate(REGIMES)}
    out["regime_code"] = out["weather_regime"].map(mapping).astype(int)
    return out


def regime_summary(df: pd.DataFrame) -> dict:
    counts = df["weather_regime"].value_counts().to_dict()
    total = len(df)
    return {
        "counts": {k: int(v) for k, v in counts.items()},
        "shares": {k: float(v) / total for k, v in counts.items()},
        "n": total,
    }
