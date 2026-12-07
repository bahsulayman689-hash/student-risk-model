# Sentinel: Student Risk AI

Early-warning system. Next.js 14 + Tailwind + Framer Motion frontend, FastAPI backend, gradient-boosted model (AUC 0.989 on a held-out 20%).

## Run
```bash
docker compose up --build        # UI http://localhost:3000  API docs http://localhost:8000/docs
# or locally
cd backend && pip install -r requirements-dev.txt && python -m ml.train && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```
## Test
`cd backend && pytest` and `cd frontend && npm test`

## ML loop
1. Every prediction is appended to `data/predictive_log.csv` (features, probability, model version).
2. The UI feedback buttons (`POST /feedback`) fill the `actual` column.
3. `POST /retrain` (or the Airflow DAG `airflow/dags/retrain_dag.py`) retrains on base data + labelled log rows and hot-swaps the model.
4. `/monitoring` reports PSI drift per feature, live accuracy from feedback, and alerts that drive the DAG.

## Design choices
- `pass_rate`, `final_score_pct`, `needs_help_*`, `stress_level_3class` are excluded: they are outcomes or derived from the target (pass_rate alone correlates -0.86 with at_risk).
- `gender_encoded` and `disability_flag` are excluded from the model for fairness.
- Explanations use occlusion against median values (per-student, model-agnostic).

## Deploy
`k8s/sentinel.yaml` (replace `OWNER`, hosts). CI/CD in `.github/workflows/ci.yml` tests, builds images to GHCR and rolls out. Backend runs 1 replica because the log is a CSV on a RWO volume; move it to Postgres to scale out.
