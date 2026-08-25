# CausalSolar

**Research question:** What is the causal effect of incorporating advanced weather information on solar forecasting error, and does that effect vary across weather regimes?

Interactive causal ML demo — **run your own experiments** in the browser, or clone for full GPU training.

## Live demo

- **App:** https://causal-solar-energy.vercel.app
- **API:** https://causal-solar-api.onrender.com
- **GitHub:** https://github.com/AvoCahDoe/causal-solar-energy

Use the **Playground** tab to run your own causal experiments (no GPU required).

## Try it locally

```bash
# Terminal 1 — API
cd backend
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash
pip install -r requirements-local.txt
export PROJECT_ROOT=..          # repo root (parent of backend/)
uvicorn app.main:app --host 0.0.0.0 --port 8001

# Terminal 2 — UI
cd frontend && npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## What you can test

### Playground (hosted + local)

No GPU retrain needed. Adjust **confounding strength**, pick an **estimator**, click **Run experiment** — see how ATE bias changes vs ground truth.

### What-if

Enter cloud cover, GHI, temperature, hour → estimated treatment effect under that weather regime.

### Full pipeline (local GPU only)

```bash
python -m causal_solar.train
```

Or use the **Train** tab in the UI (disabled on cloud deploy).

## Methods

1. **Forecasting:** RF, LightGBM, XGBoost, LSTM
2. **Classical causal:** regression, IPW, doubly robust
3. **Causal ML:** S/T/X-Learner, Causal Forest
4. **Validation:** bootstrap CIs, placebo, sensitivity, temporal PEHE

## API

| Endpoint | Description |
|----------|-------------|
| `POST /experiment` | Run interactive causal experiment |
| `POST /whatif` | Weather scenario effect estimate |
| `GET /results/summary` | ATE table |
| `GET /results/hte` | Effects by weather regime |
| `POST /train` | Full GPU pipeline (local only) |

## Repo layout

```
backend/                 FastAPI + causal_solar package
frontend/                Next.js dashboard
artifacts/results/       Pre-trained JSON + causal_sample.json
research_proposal.md     1–2 page research proposal
DEPLOY.md                Vercel + Render instructions
```

## Author

Farid Elboubkraoui — farid.elboubkraoui@w-ays.de

## License

MIT
