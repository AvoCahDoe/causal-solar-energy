# CausalSolar

**Research question:** What is the causal effect of incorporating advanced weather information on solar forecasting error, and does that effect vary across weather regimes?

Interactive causal ML demo for portfolio / research showcase — explore published results, run your own experiments in the browser, or clone for full GPU training.

## Live demo

- **App:** https://causal-solar-energy.vercel.app
- **Documentation:** https://causal-solar-energy.vercel.app/documentation
- **API:** https://causal-solar-api.onrender.com
- **GitHub:** https://github.com/AvoCahDoe/causal-solar-energy

**Headline result:** advanced weather causes ≈ **−10.3 pp** absolute forecast error on average; the payoff is small under clear skies and largest under extreme regimes.

## What to explore

| Section | What you get |
|---------|----------------|
| **Overview** | Key finding, ATE, effect by weather regime |
| **Playground** | Re-run causal estimators under adjustable confounding |
| **What-if** | Treatment effect under a weather scenario |
| **Forecasts / Causal / Robustness** | Model comparison, ATE table, validation suite |
| **Documentation** | Formal design, math, DAG, interpreted findings |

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

Full GPU retrain:

```bash
python -m causal_solar.train
```

## Methods

See **[Documentation](https://causal-solar-energy.vercel.app/documentation)** for the full write-up.

1. **Forecasting:** RF, LightGBM, XGBoost, LSTM  
2. **Classical causal:** regression, IPW, doubly robust  
3. **Causal ML:** S/T/X-Learner, Causal Forest  
4. **Validation:** bootstrap CIs, placebo, sensitivity, temporal PEHE  

## Author

Farid Elboubkraoui — farid.elboubkraoui@w-ays.de

## License

MIT
