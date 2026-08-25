"""Shared dependencies / paths."""

from __future__ import annotations

import json
from pathlib import Path


def project_root() -> Path:
    import os

    if os.environ.get("PROJECT_ROOT"):
        return Path(os.environ["PROJECT_ROOT"]).resolve()
    return Path(__file__).resolve().parents[2]


def results_dir() -> Path:
    d = project_root() / "artifacts" / "results"
    d.mkdir(parents=True, exist_ok=True)
    return d


def read_json(name: str) -> dict | list | None:
    path = results_dir() / name
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))
