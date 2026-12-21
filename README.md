<p align="center"><img src="logo_login.png" width="600" alt="Sentinel logo"></p>
<p align="center"><img src="logo_sheet.png" width="600" alt="Sentinel logo"></p>
# Sentinel: Student Risk AI

Early-warning system for school staff. Next.js 14 + Tailwind + Framer Motion frontend, FastAPI backend, gradient-boosted models (AUC 0.989 full model, 0.78 academic-only model for teachers, on a held-out 20%).

## What it does
- **Risk studio:** drag any slider and the risk updates live. Shows the factors pushing risk up or down and the "biggest levers" (what-if changes that would lower risk the most). Live previews are never stored; only "Save to log" writes to `predictive_log.csv`.
- **Cohort upload:** score a CSV of up to 50,000 students, filter by band, search by student ID.
- **Student page and handoff:** students can maintain their contact and guardian details and view their private risk record. Staff can send student details to an admin-only inbox, with in-app notifications for administrators.
- **Monitoring (admin):** PSI drift per feature, live accuracy from feedback, retrain button.
- **My security:** optional face check after the password.

## Access and roles
Staff and students sign in with **school email or school ID** + password. There is no public access; administrators create student accounts, and parents do not sign in.

| Role | Can do |
|---|---|
| student | View their own risk record and update their contact and guardian details. |
| teacher | Score students, cohort upload, feedback, and send student details to administrators. Sees only their own saved predictions. Wellbeing signals are hidden, and scoring uses a separate academic-only model (see below). |
| counselor | Everything a teacher can, plus wellbeing signals, the full model and all saved predictions. |
| admin | Everything, plus Monitoring, retraining, user management, face resets and the audit log. |

**Teacher model.** Wellbeing signals (stress, anxiety, depression, burnout, sleep, support) are counselor-only. Blanking them out of the full model made struggling students look low-risk, so teachers get a model trained without them. It is simpler and less accurate (AUC 0.78), so a Low result never rules out a wellbeing concern. Set `TEACHERS_SEE_WELLBEING=true` to give teachers the full model.

**Security.** Passwords are hashed with scrypt, sessions are 8-hour JWTs, 5 failed logins lock an account for 15 minutes, and sign-ins, saved predictions, uploads, feedback, retrains and face events are written to the audit log.

**Face check (optional, per user).** Under *My security* a staff member confirms their password and scans their face. Afterwards sign-in needs password then a face check with a blink for liveness. Photos never leave the browser: only a 128-number descriptor is sent, stored encrypted (key derived from `SECRET_KEY`; changing it means everyone re-enrols). 5 failed face checks lock that account for 15 minutes. An admin can reset a user's face check. Match strictness is `FACE_THRESHOLD` (default 0.5); every attempt's distance is in the audit log for tuning. It is a second step, not a replacement for the password, and a blink check does not stop a video replay.

## First run
Create a `.env` file next to `docker-compose.yml` (or set these in the backend terminal):
```
SECRET_KEY=<long random string>
BOOTSTRAP_ADMIN_EMAIL=you@school.edu
BOOTSTRAP_ADMIN_PASSWORD=<10+ characters>
```
Sign in as that admin and create teacher/counselor accounts under **Users and audit**. CLI alternative:
`python -m app.manage create --email ... --staff-id ... --name ... --role teacher --password ...`

## Run
```bash
docker compose up --build        # UI http://localhost:3000  API docs http://localhost:8000/docs
# or locally
cd backend && pip install -r requirements-dev.txt && python -m ml.train && uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```
Run `python -m ml.train` once on your own machine so the saved models match your scikit-learn version.

## Test
`cd backend && pytest` (30 tests) and `cd frontend && npm test` (12 tests).

## ML loop
1. Every saved prediction is appended to `data/predictive_log.csv` (features, probability, model version, who saved it, which model scored it).
2. The UI feedback buttons (`POST /feedback`) fill the `actual` column.
3. `POST /retrain` (or the Airflow DAG `airflow/dags/retrain_dag.py`, which signs in with an admin service account) retrains on base data + labelled log rows and hot-swaps both models. Rows scored by the academic model only train the academic model, because their wellbeing values are placeholders.
4. `/monitoring` reports PSI drift per feature, live accuracy from feedback, and alerts that drive the DAG.

## Design choices
- `pass_rate`, `final_score_pct`, `needs_help_*`, `stress_level_3class` are excluded: they are outcomes or derived from the target (pass_rate alone correlates -0.86 with at_risk).
- `gender_encoded` and `disability_flag` are excluded from the models for fairness.
- Explanations use occlusion against median values (per-student, model-agnostic). With strongly correlated inputs (stress, anxiety, burnout) a single extreme value can look odd; enter them together.

## Logo and brand assets
The only source files are `frontend/assets/logo/*.svg`. After editing run `cd frontend && npm run logos` to regenerate the tab icon, `favicon.ico`, Apple and Android icons (incl. maskable) and the one-colour mark. The `logo-assets` workflow (`.github/workflows/logo.yml`) regenerates them on every pull request and fails if the committed files are stale. See `frontend/assets/logo/README.md`.

## Deploy
`k8s/sentinel.yaml` (replace `OWNER`, hosts; create a `sentinel-secrets` secret with `secret-key`, `admin-email`, `admin-password`). CI/CD in `.github/workflows/ci.yml` tests, builds images to GHCR and rolls out. Backend runs 1 replica because the log and user database are files on a RWO volume; move them to Postgres to scale out.

### Vercel frontend
In Vercel, import this repository and set the project **Root Directory** to `frontend`. The `frontend/vercel.json` config selects Next.js. Set `NEXT_PUBLIC_API_URL` to the deployed API's HTTPS URL in the Vercel project environment variables, then redeploy. The backend must be deployed separately and configured to allow the Vercel site's origin in `CORS_ORIGINS`. Camera access for the face check requires HTTPS (or localhost).

### Fly.io backend
The root `fly.toml` selects `backend/Dockerfile` for this monorepo. The API also requires a persistent `state` volume and the `SECRET_KEY`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, and `CORS_ORIGINS` environment variables. The Dockerfile expects `data/final_student_dataset.csv` in the build context; this local student dataset is intentionally not tracked by Git. Do not deploy it to a third-party builder unless you are authorized to share that data. Use an approved private-data deployment method before running `fly deploy`.

## Before real student data
Get the school's approval and consent under its data policy, host inside an approved environment, and never use a risk score as the only basis for a decision about a student.
