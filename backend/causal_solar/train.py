"""CLI: python -m causal_solar.train"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Ensure backend root on path when run as module
BACKEND = Path(__file__).resolve().parents[1]
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


def main():
    parser = argparse.ArgumentParser(description="Train CausalSolar pipeline")
    parser.add_argument("--start", default="2022-06-01")
    parser.add_argument("--end", default="2023-12-31")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--lstm-epochs", type=int, default=8)
    parser.add_argument("--force-data", action="store_true")
    parser.add_argument(
        "--models",
        default="random_forest,lightgbm,xgboost,lstm",
        help="Comma-separated model names",
    )
    args = parser.parse_args()

    from causal_solar.train_pipeline import run_pipeline

    summary = run_pipeline(
        start=args.start,
        end=args.end,
        seed=args.seed,
        lstm_epochs=args.lstm_epochs,
        force_data=args.force_data,
        models=[m.strip() for m in args.models.split(",") if m.strip()],
    )
    print("True ATE:", summary["true_ate"])
    print("Trained at:", summary["trained_at"])
    for row in summary["ate_table"]:
        print(f"  {row['method']}: ATE={row['ate']:.3f} (bias={row['abs_bias']:.3f})")


if __name__ == "__main__":
    main()
