# FoodGuard

FoodGuard checks food storage conditions with deterministic rules. Cooked-dish
checks use general FSSAI guidance for India. Food-item checks use the USDA FSIS
FoodKeeper data snapshot and should be treated as a US reference.

## What the assessment does

- Lets users check a FoodKeeper item or a cooked dish.
- Uses preparation time, time between 5°C and 60°C, current temperature, and
  confirmation of continuous cold storage for the general cooked-dish check.
- Uses cautious thresholds from the linked FSSAI references: chilled food at
  or below 5°C, frozen food at or below -18°C, and hot holding at or above
  60°C. The cooked-food home guide gives broad time ranges, not recipe-specific
  shelf lives.
- Uses the selected FoodKeeper product's refrigerator, pantry, and freezer
quality guidance when available.
- Reports its rule basis, a qualitative confidence level, and an explicit
warning when the request falls outside its documented assessment range.

This is consumer guidance, not a guarantee that food is safe. Risk categories
are not probabilities. The check cannot determine whether a product is open,
damaged, contaminated, or has been handled correctly at every point.

## FoodKeeper data

`backend/data/foodkeeper.json` contains the USDA FSIS FoodKeeper public-domain
data snapshot (data version 128; source file last modified in 2018). The
`/options` endpoint returns the categories and specific products from this
snapshot. Product shelf-life data may vary with preparation and package state;
follow the product label and check the current USDA FoodKeeper entry.

Prepared-dish checks do not infer safety from the dish name or ingredients.
They use general FSSAI home-storage guidance, which cannot establish a
recipe-specific expiry date. If the time in the 5–60°C range or continuous cold
storage is unknown, FoodGuard says it cannot estimate a remaining window.

Sources:

- [USDA FSIS FoodKeeper data](https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json)
- [USDA FSIS danger zone guidance](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/danger-zone-40f-140f)
- [FoodSafety.gov cold food storage charts](https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts)
- [FoodSafety.gov FoodKeeper app](https://www.foodsafety.gov/keep-food-safe/foodkeeper-app)
- [FSSAI Eat Right India home food-safety guide](https://sharefood.eatrightindia.gov.in/pdf/Guidance-Document-for-home.pdf)
- [FSSAI Bhog food-handling manual](https://www.fssai.gov.in/upload/knowledge_hub/1703415b34b13318ad0Bhog%20Manual.pdf)

## Requirements

- Python 3.9 or newer
- Node.js 20.19+ or 22.12+

## Backend setup

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
.venv/bin/uvicorn main:app --reload --port 8000
```

The API is available at `http://127.0.0.1:8000`. `GET /health` reports service
status; `GET /options` supplies FoodKeeper categories, food items, and packaging
options. `POST /predict` checks a FoodKeeper item, and `POST /assess-dish`
checks a prepared dish using its reported storage history.

## Frontend setup

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The frontend defaults to `http://127.0.0.1:8000` when `VITE_API_URL` is unset.
Set `VITE_API_URL` to the deployed backend URL for production.

## Configuration

Backend configuration is documented in [`backend/.env.example`](backend/.env.example):

- `CORS_ORIGINS`: comma-separated browser origins.
- `PREDICT_RATE_LIMIT_PER_MINUTE`: per-client in-memory limit; defaults to 30.

The in-memory rate limit is per process. Deployments with multiple workers or
instances should also enforce a shared limit at their gateway.

## Tests and checks

```bash
cd backend
.venv/bin/python -m unittest discover -s tests -v
cd ../frontend
npm run lint
npm run build
```

GitHub Actions runs these backend and frontend checks on pushes and pull
requests.

## Project layout

```text
foodguard/
├── backend/
│   ├── data/foodkeeper.json
│   ├── foodkeeper.py
│   ├── main.py
│   ├── prepared_dishes.py
│   ├── safety_rules.py
│   ├── requirements.txt
│   └── tests/
└── frontend/
    ├── src/
    └── package.json
```

The repository does not currently declare a license for its application code.
The USDA FoodKeeper data is public domain as U.S. government work.
