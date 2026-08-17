# Fraud Transaction Detector

An end-to-end fraud detection system: a Python ML pipeline that trains an
XGBoost classifier on financial transaction data, a FastAPI service that
serves predictions from it, and a Next.js frontend that lets a user check a
transaction in the browser.

| Metric    | Score  |
|-----------|--------|
| Recall    | 0.985  |
| ROC-AUC   | 0.9996 |
| F1-score  | 0.710  |
| Precision | 0.556  |

Recall is optimized for on purpose — the model is tuned to catch ~98.5% of
actual frauds, accepting more false positives in exchange. See
[`backend/docs/decisions`](backend/docs/decisions) for the reasoning.

---

## Architecture

Two independently deployed services. The browser never talks to the ML
backend directly — it only calls same-origin routes on the frontend, which
proxy the request server-side. This avoids HTTPS→HTTP mixed-content
blocking, since the frontend is served over HTTPS (Vercel) but the backend
is plain HTTP (EC2).

```
┌──────────────────────────────────────────────┐
│ Browser                                      │
│ /predict page (fills out a transaction form) │
└──────────────────────────────────────────────┘
               │
     ▼ fetch (same-origin)
┌───────────────────────────────────┐
│ Next.js frontend  (Vercel, HTTPS) │
│ app/api/predict/route.ts          │
│ app/api/health/route.ts           │
└───────────────────────────────────┘
               │
▼ server-side proxy call (HTTP)
┌──────────────────────────────────┐
│ FastAPI backend  (AWS EC2, HTTP) │
│ POST /predict                    │
│ GET  /health                     │
└──────────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────────┐
│ scaler.pkl  ->  build_features()  ->  XGBoost model.ubj │
│ (model + scaler loaded once at startup via MODEL_URI)   │
└─────────────────────────────────────────────────────────┘
```

**Request flow for a prediction:**

1. User fills the form on `/predict` (frontend).
2. The page calls the same-origin route `app/api/predict/route.ts`.
3. That route (running server-side on Vercel) forwards the request to the
   EC2-hosted FastAPI backend and normalizes any error response into a
   simple `{ error: string }` shape.
4. FastAPI validates the payload with Pydantic (`Transaction` schema),
   builds features with the exact same `build_features` function used at
   training time (so serving can never drift from training), scales them
   with the fitted `scaler.pkl`, and scores them with the XGBoost model.
5. The model is loaded once at API startup (not per request) from the path
   in the `MODEL_URI` env var — set to a self-contained model folder copied
   into the Docker image, so the container never depends on the local
   MLflow registry's absolute paths.
6. The response (`fraud_probability`, `is_fraud_predicted`) flows back
   through the proxy to the browser.

**Deployment pipeline** (backend): every push to `main` runs CI —

```
git push main → pytest → build & push Docker image → SSH into EC2 → pull + restart container
```

defined in [`backend/.github/workflows/ci.yml`](backend/.github/workflows/ci.yml).

---

## Repository structure

```
.
├── backend/     FastAPI service + ML training pipeline (Python)
└── frontend/    Next.js web client (TypeScript)
```

### `backend/`

```
backend/
├── configs/config.yaml       # All paths + hyperparameters (single source of truth)
├── data/raw/                 # Original dataset (DVC-tracked, not stored in git)
├── docs/decisions/           # Architecture Decision Records (ADRs)
├── models/scaler.pkl         # Fitted StandardScaler
├── mlruns/                   # MLflow-tracked model artifacts (model.ubj + metadata)
├── notebooks/                # EDA + model experimentation
├── src/
│   ├── config.py             # Loads config.yaml, resolves paths
│   ├── data/
│   │   ├── make_dataset.py   # Load raw -> clean -> save
│   │   └── split_data.py     # Stratified train/test split
│   ├── features/build_features.py  # Feature engineering + scaling
│   ├── models/
│   │   ├── train_model.py    # Train + evaluate + register (MLflow)
│   │   └── predict.py        # Load model + run predictions
│   └── api/
│       ├── main.py           # FastAPI app (startup model load, /predict, /health)
│       └── schemas.py        # Pydantic request/response models
├── tests/                    # pytest unit tests
├── .github/workflows/ci.yml  # CI/CD: test -> build -> deploy
├── Dockerfile                # Multi-stage build for the API image
└── requirements.txt
```

### `frontend/`

```
frontend/
├── app/
│   ├── page.tsx               # Landing page with live API status badge
│   ├── predict/page.tsx       # Transaction fraud-check form
│   ├── about/page.tsx         # Project info and model metrics
│   └── api/
│       ├── predict/route.ts   # Server-side proxy -> backend /predict
│       └── health/route.ts    # Server-side proxy -> backend /health
├── components/                # UI components (form, result card, gauge, theme toggle, ...)
├── lib/api.ts                 # Typed fetch client for the proxy routes
└── package.json
```

---

## Tech stack

| Layer                 | Tool |
|------------------------|------|
| Model                  | XGBoost |
| Hyperparameter tuning  | Optuna |
| Experiment tracking / registry | MLflow |
| Data versioning        | DVC |
| Backend API            | FastAPI + Uvicorn, Pydantic |
| Backend testing        | pytest |
| Backend container      | Docker (multi-stage build) |
| Backend host           | AWS EC2 |
| CI/CD                  | GitHub Actions |
| Frontend framework     | Next.js 16 (App Router) + TypeScript |
| Frontend styling       | Tailwind CSS v4 |
| Frontend hosting       | Vercel |

---

## Running it locally

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Full pipeline, in order (raw data -> registered model):
python -m src.data.make_dataset
python -m src.features.build_features
python -m src.data.split_data
python -m src.models.train_model

# Serve the API:
uvicorn src.api.main:app --reload
```

API docs at **http://localhost:8000/docs**.

```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{
        "type": "TRANSFER",
        "amount": 181.0,
        "oldbalanceOrg": 181.0,
        "newbalanceOrig": 0.0,
        "oldbalanceDest": 0.0,
        "newbalanceDest": 0.0
      }'
```

```json
{ "fraud_probability": 0.967, "is_fraud_predicted": 1 }
```

Run tests: `python -m pytest` (uses a fake model, so it runs in seconds
without needing MLflow or the real artifacts).

### Frontend

```bash
cd frontend
npm install
```

Set the backend URL the proxy routes should call:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000   # or your deployed backend
```

```bash
npm run dev
```

Visit **http://localhost:3000**.

---

## Configuration

Backend behavior — file paths, split ratio, model hyperparameters, MLflow
names, decision threshold — is centralized in
[`backend/configs/config.yaml`](backend/configs/config.yaml). Change
behavior there; no code changes needed.

## Design decisions

Key engineering tradeoffs are documented as ADRs in
[`backend/docs/decisions/`](backend/docs/decisions):

1. [Why XGBoost](backend/docs/decisions/0001-why-xgboost.md)
2. [Dropped features](backend/docs/decisions/0002-dropped-features.md)
3. [Handling class imbalance](backend/docs/decisions/0003-handling-class-imbalance.md)
4. [Config-driven design](backend/docs/decisions/0004-config-driven-design.md)
5. [MLflow model registry](backend/docs/decisions/0005-mlflow-model-registry.md)

## License

[MIT](backend/LICENSE)
