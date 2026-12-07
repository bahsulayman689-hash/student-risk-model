# Sentinel: Student Risk AI

Early-warning system. Next.js 14 + Tailwind + Framer Motion frontend, FastAPI backend, gradient-boosted model (AUC 0.989 on a held-out 20%).

## Access and roles
Staff sign in with **school email or school ID** + password. Student accounts are created by an admin and sign in with their own school email; each account is linked to a `student_id` in the dataset and can view only its own risk summary.

| Role | Can do |
|---|---|
| student | View only the risk summary linked to their student ID. |
| teacher | Score students, cohort upload, feedback. Sees only their own saved predictions. Wellbeing signals hidden and ignored (set `TEACHERS_SEE_WELLBEING=true` to allow). |
| counselor | Everything a teacher can, plus wellbeing signals and all saved predictions. |
| admin | Everything, plus Monitoring, retraining, user management and the audit log. |

Passwords are hashed with scrypt, sessions are 8-hour JWTs, 5 failed logins lock an account for 15 minutes, and sign-ins, saved predictions, uploads, feedback and retrains are written to the audit log.

First run needs a `.env` file next to `docker-compose.yml`:
```
SECRET_KEY=<long random string>
BOOTSTRAP_ADMIN_EMAIL=you@school.edu
BOOTSTRAP_ADMIN_PASSWORD=<10+ characters>
```
Then sign in as that admin and create student accounts under **Users and audit**, using each student's own email and the matching dataset `student_id`. The bootstrap admin email is reserved for the admin account. Student passwords must be at least 10 characters. Create teacher/counselor accounts from the same page. CLI alternative: `python -m app.manage create --email ... --staff-id ... --name ... --role teacher --password ...`

## Run
```bash
docker compose up --build        # UI http://localhost:3000  API docs http://localhost:8000/docs
# or locally
cd backend && pip install -r requirements-dev.txt && python -m ml.train && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```
## Test
`cd backend && pytest` (24 tests) and `cd frontend && npm test`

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

### Vercel frontend
In Vercel, import this repository and set the project **Root Directory** to `frontend`. The `frontend/vercel.json` config selects Next.js. Set `NEXT_PUBLIC_API_URL` to the deployed API's HTTPS URL in the Vercel project environment variables, then redeploy. The backend must be deployed separately and configured to allow the Vercel site's origin in `CORS_ORIGINS`.

### Fly.io backend
The root `fly.toml` selects `backend/Dockerfile` for this monorepo. The API also requires a persistent `state` volume and the `SECRET_KEY`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, and `CORS_ORIGINS` environment variables. The Dockerfile expects `data/final_student_dataset.csv` in the build context; this local student dataset is intentionally not tracked by Git. Do not deploy it to a third-party builder unless you are authorized to share that data. Use an approved private-data deployment method before running `fly deploy`.
