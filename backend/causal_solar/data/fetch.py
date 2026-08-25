"""Open-Meteo weather fetch + pvlib PV power generation with disk cache."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import pvlib
import requests

# Default multi-site panel (EU + US sunbelt)
DEFAULT_SITES: list[dict[str, Any]] = [
    {"id": "seville", "name": "Seville, ES", "lat": 37.3891, "lon": -5.9845, "tz": "Europe/Madrid"},
    {"id": "munich", "name": "Munich, DE", "lat": 48.1351, "lon": 11.5820, "tz": "Europe/Berlin"},
    {"id": "phoenix", "name": "Phoenix, US", "lat": 33.4484, "lon": -112.0740, "tz": "America/Phoenix"},
    {"id": "sydney", "name": "Sydney, AU", "lat": -33.8688, "lon": 151.2093, "tz": "Australia/Sydney"},
]

OPEN_METEO_URL = "https://archive-api.open-meteo.com/v1/archive"

HOURLY_VARS = [
    "temperature_2m",
    "relative_humidity_2m",
    "windspeed_10m",
    "shortwave_radiation",
    "direct_radiation",
    "diffuse_radiation",
    "cloudcover",
]


def _project_root() -> Path:
    import os

    if os.environ.get("PROJECT_ROOT"):
        return Path(os.environ["PROJECT_ROOT"]).resolve()
    # backend/causal_solar/data/fetch.py → repo root
    return Path(__file__).resolve().parents[3]


def cache_dir() -> Path:
    d = _project_root() / "data" / "processed"
    d.mkdir(parents=True, exist_ok=True)
    return d


def _cache_key(sites: list[dict], start: str, end: str) -> str:
    payload = f"{[(s['id'], s['lat'], s['lon']) for s in sites]}|{start}|{end}"
    return hashlib.md5(payload.encode()).hexdigest()[:12]


def fetch_site_weather(lat: float, lon: float, start: str, end: str) -> pd.DataFrame:
    """Fetch hourly archive weather from Open-Meteo."""
    params = {
        "latitude": lat,
        "longitude": lon,
        "start_date": start,
        "end_date": end,
        "hourly": ",".join(HOURLY_VARS),
        "timezone": "UTC",
    }
    resp = requests.get(OPEN_METEO_URL, params=params, timeout=120)
    resp.raise_for_status()
    data = resp.json()["hourly"]
    df = pd.DataFrame(data)
    df["time"] = pd.to_datetime(df["time"], utc=True)
    df = df.rename(
        columns={
            "temperature_2m": "temp",
            "relative_humidity_2m": "humidity",
            "windspeed_10m": "wind",
            "shortwave_radiation": "ghi",
            "direct_radiation": "dni",
            "diffuse_radiation": "dhi",
            "cloudcover": "cloud_cover",
        }
    )
    return df


def simulate_pv_power(df: pd.DataFrame, lat: float, lon: float, capacity_kw: float = 100.0) -> pd.Series:
    """Convert irradiance to AC power (kW) via pvlib ModelChain-lite."""
    location = pvlib.location.Location(lat, lon, tz="UTC")
    times = pd.DatetimeIndex(df["time"])
    solar_position = location.get_solarposition(times)

    # Effective irradiance with simple POA approximation (fixed tilt = latitude)
    tilt = abs(lat)
    surface_azimuth = 180.0 if lat >= 0 else 0.0
    dni_extra = pvlib.irradiance.get_extra_radiation(times)
    poa = pvlib.irradiance.get_total_irradiance(
        surface_tilt=tilt,
        surface_azimuth=surface_azimuth,
        dni=df["dni"].values,
        ghi=df["ghi"].values,
        dhi=df["dhi"].values,
        solar_zenith=solar_position["apparent_zenith"].values,
        solar_azimuth=solar_position["azimuth"].values,
        dni_extra=dni_extra.values,
        model="haydavies",
    )
    poa_global = poa["poa_global"]
    if hasattr(poa_global, "values"):
        poa_global = poa_global.values
    poa_global = np.clip(np.asarray(poa_global, dtype=float), 0, None)

    # Temperature-corrected module efficiency (simple)
    temp_cell = df["temp"].values + poa_global * 0.025
    eta = 0.18 * (1 - 0.004 * (temp_cell - 25))
    eta = np.clip(eta, 0.05, 0.22)

    # DC power then inverter efficiency
    p_dc = capacity_kw * (poa_global / 1000.0) * (eta / 0.18)
    p_ac = np.clip(p_dc * 0.96, 0, capacity_kw)

    # Night zeros already handled; add tiny measurement noise
    rng = np.random.default_rng(42)
    noise = rng.normal(0, 0.3, size=len(p_ac))
    p_ac = np.clip(p_ac + noise * (p_ac > 1), 0, capacity_kw)
    return pd.Series(p_ac, index=df.index, name="power_kw")


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    """Engineer temporal, lag, and clear-sky features."""
    out = df.copy()
    out["hour"] = out["time"].dt.hour
    out["doy"] = out["time"].dt.dayofyear
    out["month"] = out["time"].dt.month
    out["sin_hour"] = np.sin(2 * np.pi * out["hour"] / 24)
    out["cos_hour"] = np.cos(2 * np.pi * out["hour"] / 24)
    out["sin_doy"] = np.sin(2 * np.pi * out["doy"] / 365)
    out["cos_doy"] = np.cos(2 * np.pi * out["doy"] / 365)

    # Clear-sky index
    ghi_cs = np.maximum(out["ghi"].rolling(24 * 7, min_periods=1).max(), 1.0)
    out["clearsky_index"] = np.clip(out["ghi"] / ghi_cs, 0, 1.5)

    for lag in (1, 2, 3, 24, 48):
        out[f"power_lag_{lag}"] = out["power_kw"].shift(lag)
        out[f"ghi_lag_{lag}"] = out["ghi"].shift(lag)

    out["power_roll_mean_24"] = out["power_kw"].shift(1).rolling(24, min_periods=1).mean()
    out["ghi_roll_std_6"] = out["ghi"].shift(1).rolling(6, min_periods=1).std().fillna(0)
    return out


BASIC_FEATURES = [
    "temp",
    "humidity",
    "wind",
    "sin_hour",
    "cos_hour",
    "sin_doy",
    "cos_doy",
    "power_lag_1",
    "power_lag_2",
    "power_lag_3",
    "power_lag_24",
    "power_lag_48",
    "power_roll_mean_24",
]

ADVANCED_FEATURES = BASIC_FEATURES + [
    "ghi",
    "dni",
    "dhi",
    "cloud_cover",
    "clearsky_index",
    "ghi_lag_1",
    "ghi_lag_24",
    "ghi_roll_std_6",
]


def load_or_build_dataset(
    start: str = "2022-01-01",
    end: str = "2023-12-31",
    sites: list[dict[str, Any]] | None = None,
    force: bool = False,
    progress_cb=None,
) -> pd.DataFrame:
    """Load cached parquet or fetch + simulate + feature-engineer."""
    sites = sites or DEFAULT_SITES
    key = _cache_key(sites, start, end)
    path = cache_dir() / f"solar_panel_{key}.parquet"
    if path.exists() and not force:
        if progress_cb:
            progress_cb(10, f"Loaded cached data from {path.name}")
        return pd.read_parquet(path)

    frames: list[pd.DataFrame] = []
    n = len(sites)
    for i, site in enumerate(sites):
        if progress_cb:
            progress_cb(5 + int(40 * i / n), f"Fetching weather: {site['name']}")
        weather = fetch_site_weather(site["lat"], site["lon"], start, end)
        weather["site_id"] = site["id"]
        weather["site_name"] = site["name"]
        weather["lat"] = site["lat"]
        weather["lon"] = site["lon"]
        weather["power_kw"] = simulate_pv_power(weather, site["lat"], site["lon"])
        weather = build_features(weather)
        frames.append(weather)

    if progress_cb:
        progress_cb(50, "Merging sites and writing cache")
    full = pd.concat(frames, ignore_index=True)
    full = full.dropna().reset_index(drop=True)
    # Daytime filter: keep hours with meaningful solar potential
    full = full[full["ghi"] > 5].reset_index(drop=True)
    full.to_parquet(path, index=False)
    return full
