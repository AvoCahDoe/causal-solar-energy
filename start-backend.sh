#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/backend"
source .venv/Scripts/activate 2>/dev/null || source .venv/bin/activate
export PROJECT_ROOT="$(cd .. && pwd)"
export PORT=8001
uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
