# Deploy CausalSolar

## Architecture

| Service | Platform | URL |
|---------|----------|-----|
| Frontend (Next.js) | Vercel | `https://your-app.vercel.app` |
| API (FastAPI) | Render | `https://causal-solar-api.onrender.com` |

## 1. GitHub

Push the repo to `causal-solar-energy` (public).

## 2. Render (API)

1. Go to [Render Dashboard](https://dashboard.render.com) → **New** → **Blueprint**
2. Connect GitHub repo `causal-solar-energy`
3. Render reads [`render.yaml`](render.yaml) automatically
4. Wait for deploy; copy the service URL (e.g. `https://causal-solar-api.onrender.com`)
5. Verify: `curl https://causal-solar-api.onrender.com/health`

**Note:** Cloud mode disables full GPU training. Playground (`POST /experiment`) works on CPU.

## 3. Vercel (Frontend)

1. Go to [Vercel Dashboard](https://vercel.com/new)
2. Import GitHub repo `causal-solar-energy`
3. Set **Root Directory** to `frontend`
4. Add environment variable:
   - `NEXT_PUBLIC_API_URL` = your Render API URL
5. Deploy

## 4. Smoke test

1. Open https://causal-solar-energy.vercel.app
2. **Overview** tab loads pre-trained results
3. **Playground** → adjust confounding → **Run experiment** → see ATE chart
4. **What-if** → move sliders → **Estimate effect**

## Local full stack (with GPU training)

```bash
# Backend
cd backend
python -m venv .venv && source .venv/Scripts/activate  # or bin/activate
pip install -r requirements-local.txt
export PROJECT_ROOT=..  # repo root
python -m causal_solar.train   # optional
uvicorn app.main:app --host 0.0.0.0 --port 8001

# Frontend
cd frontend && npm install && npm run dev
```

Or run `start-backend.bat` / `start-backend.sh` and `npm run dev` in frontend.

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Status, deploy mode |
| POST | `/experiment` | Interactive causal experiment |
| POST | `/whatif` | Weather scenario lookup |
| GET | `/results/*` | Pre-trained artifacts |
| POST | `/train` | Full pipeline (local only) |
