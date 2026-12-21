import io
from functools import lru_cache
from pathlib import Path
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from ml.features import FEATURES, FEATURE_NAMES
from ml.train import train
from app import auth, config
from app.schemas import FeedbackIn, StudentFeatures, StudentProfileIn, StudentReportIn
from app.service import Service, band

app = FastAPI(title="Student Risk AI", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
auth.init()
svc = Service()
STAFF = ("teacher", "counselor", "admin")
WELLBEING = {k for k, v in FEATURES.items() if v[4] == "Wellbeing"}


def hidden(user) -> set:
    """Wellbeing signals are counselor/admin only (unless TEACHERS_SEE_WELLBEING=true)."""
    return set() if user["can_see_wellbeing"] else WELLBEING


def scrub(row: dict, user) -> dict:
    return {k: (FEATURES[k][3] if k in hidden(user) else v) for k, v in row.items()}


class LoginIn(BaseModel):
    identifier: str
    password: str


class NewUser(BaseModel):
    name: str
    email: str
    staff_id: str = ""
    student_id: str | None = None
    role: str
    password: str


class PasswordIn(BaseModel):
    current_password: str
    new_password: str


@app.get("/")
def root():
    return {"name": "Student Risk AI", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health():
    return {"status": "ok", "model_version": svc.meta["version"]}


# ---------------- auth ----------------
@app.post("/auth/login")
def login(b: LoginIn):
    token, user = auth.login(b.identifier, b.password)
    return {"token": token, "user": user}


@app.get("/auth/me")
def me(user=Depends(auth.current_user)):
    return user


@app.post("/auth/change-password")
def change_password(b: PasswordIn, user=Depends(auth.current_user)):
    ident = user["email"]
    try:
        auth.login(ident, b.current_password)
    except HTTPException:
        raise HTTPException(400, "Current password is incorrect")
    auth.set_password(user["id"], b.new_password)
    auth.audit(user["id"], user["email"], "password_changed")
    return {"ok": True}


@app.get("/admin/users")
def users(user=Depends(auth.require("admin"))):
    return auth.list_users()


@app.post("/admin/users")
def new_user(b: NewUser, user=Depends(auth.require("admin"))):
    u = auth.create_user(b.email, b.staff_id, b.name, b.role, b.password, b.student_id)
    auth.audit(user["id"], user["email"], "user_created", f"{u['email']} ({u['role']})")
    return u


@app.post("/admin/users/{uid}/active/{state}")
def toggle(uid: int, state: int, user=Depends(auth.require("admin"))):
    if uid == user["id"]:
        raise HTTPException(400, "You cannot disable your own account")
    auth.set_active(uid, bool(state))
    auth.audit(user["id"], user["email"], "user_enabled" if state else "user_disabled", str(uid))
    return {"ok": True}


@app.get("/admin/audit")
def audit_log(n: int = 100, user=Depends(auth.require("admin"))):
    return auth.recent_audit(n)


# ---------------- model ----------------
@lru_cache(maxsize=4)
def _student_records(path: str, modified_ns: int) -> pd.DataFrame:
    return pd.read_csv(path, usecols=["student_id", *FEATURE_NAMES], dtype={"student_id": "string"})


@app.get("/student/me")
def student_record(user=Depends(auth.require("student"))):
    student_id = user["student_id"]
    if not student_id:
        raise HTTPException(409, "This account is not linked to a student record")
    if not config.DATA_PATH.is_file():
        raise HTTPException(503, "Student records are unavailable")
    try:
        records = _student_records(str(config.DATA_PATH), config.DATA_PATH.stat().st_mtime_ns)
    except ValueError as exc:
        raise HTTPException(503, "The student dataset is missing required columns") from exc
    matches = records[records["student_id"].str.strip() == student_id]
    if matches.empty:
        raise HTTPException(404, "No student record is linked to this account")
    if len(matches) > 1:
        raise HTTPException(409, "The linked student ID matches multiple records")
    row = matches.iloc[0][FEATURE_NAMES].to_dict()
    result = svc.predict_one(row, log=False)
    return {
        "student_id": student_id,
        "probability": result["probability"],
        "risk_band": result["risk_band"],
        "model_version": result["model_version"],
    }


@app.get("/student/profile")
def get_student_profile(user=Depends(auth.require("student"))):
    profile = auth.student_profile(user["id"])
    if profile is None:
        raise HTTPException(404, "Student profile not found")
    return profile


@app.put("/student/profile")
def save_student_profile(profile: StudentProfileIn, user=Depends(auth.require("student"))):
    saved = auth.update_student_profile(user["id"], profile.model_dump())
    if saved is None:
        raise HTTPException(404, "Student profile not found")
    return saved


@app.post("/student-reports")
def submit_student_report(report: StudentReportIn, user=Depends(auth.require(*STAFF))):
    saved = auth.create_student_report(user["id"], report.model_dump())
    auth.audit(user["id"], user["email"], "student_details_shared", f"report {saved['id']}")
    return saved


@app.get("/admin/student-reports")
def admin_student_reports(user=Depends(auth.require("admin"))):
    return auth.list_student_reports()


@app.get("/admin/student-reports/notifications")
def admin_student_report_notifications(user=Depends(auth.require("admin"))):
    return auth.list_student_report_notifications()


@app.get("/model")
def model_info(user=Depends(auth.require(*STAFF))):
    m, h = svc.meta, hidden(user)
    return {"version": m["version"], "trained_at": m["trained_at"], "rows": m["rows"], "feedback_rows": m["feedback_rows"],
            "metrics": m["metrics"], "importance": {k: v for k, v in m["importance"].items() if k not in h},
            "features": [{"name": k, "label": v[0], "min": v[1], "max": v[2], "default": v[3], "group": v[4]} for k, v in FEATURES.items() if k not in h]}


@app.post("/predict")
def predict(s: StudentFeatures, log: bool = True, user=Depends(auth.require(*STAFF))):
    """log=false gives a live what-if preview that is NOT written to predictive_log.csv."""
    out = svc.predict_one(scrub(s.model_dump(), user), log=log, user_id=user["id"], exclude=hidden(user))
    if log:
        auth.audit(user["id"], user["email"], "prediction_saved", out["prediction_id"])
    return out


@app.post("/recommend")
def recommend(s: StudentFeatures, user=Depends(auth.require(*STAFF))):
    return svc.recommend(scrub(s.model_dump(), user), exclude=hidden(user))


@app.post("/predict/batch")
async def predict_batch(file: UploadFile = File(...), user=Depends(auth.require(*STAFF))):
    try:
        df = pd.read_csv(io.BytesIO(await file.read()))
    except Exception:
        raise HTTPException(400, "Could not parse CSV")
    if len(df) == 0 or len(df) > 50000:
        raise HTTPException(400, "CSV must have between 1 and 50,000 rows")
    if not set(FEATURE_NAMES) & set(df.columns):
        raise HTTPException(400, "CSV has none of the expected feature columns")
    for c in FEATURE_NAMES:
        if c not in df.columns or c in hidden(user):
            df[c] = FEATURES[c][3]
    ids, p = svc.predict_batch(df[FEATURE_NAMES], user_id=user["id"])
    auth.audit(user["id"], user["email"], "batch_scored", f"{len(df)} rows")
    out = df.assign(prediction_id=ids, probability=p.round(4), risk_band=[band(x) for x in p])
    summary = out["risk_band"].value_counts().to_dict()
    top = out.sort_values("probability", ascending=False).head(200)
    cols = [c for c in ("student_id",) if c in out.columns] + ["prediction_id", "probability", "risk_band"]
    return {"rows": len(out), "summary": summary, "top": top[cols].to_dict("records")}


@app.post("/feedback")
def feedback(f: FeedbackIn, user=Depends(auth.require(*STAFF))):
    if not svc.add_feedback(f.prediction_id, f.actual, user["id"], restrict=user["role"] == "teacher"):
        raise HTTPException(404, "prediction_id not found")
    auth.audit(user["id"], user["email"], "feedback", f"{f.prediction_id}={f.actual}")
    return {"ok": True}


@app.get("/log/recent")
def recent(n: int = 20, user=Depends(auth.require(*STAFF))):
    log = svc.read_log()
    if user["role"] == "teacher":  # teachers only see predictions they saved themselves
        log = log[log["user_id"].astype(str) == str(user["id"])]
    log = log.tail(min(n, 200))
    recent_rows = log[["prediction_id", "timestamp", "probability", "risk_band", "actual"]].copy()
    recent_rows["timestamp"] = recent_rows["timestamp"].fillna("")
    recent_rows["risk_band"] = recent_rows["risk_band"].fillna("")
    recent_rows["actual"] = recent_rows["actual"].map(lambda value: "" if pd.isna(value) else value)
    return recent_rows.iloc[::-1].to_dict("records")


# ---------------- admin only ----------------
@app.get("/monitoring")
def monitoring(user=Depends(auth.require("admin"))):
    return svc.monitoring()


@app.post("/retrain")
def retrain(user=Depends(auth.require("admin"))):
    meta = train(config.DATA_PATH, config.LOG_PATH, config.ARTIFACTS)
    svc.load()
    auth.audit(user["id"], user["email"], "retrained", f"v{meta['version']} auc={meta['metrics']['auc']}")
    return {"version": meta["version"], "rows": meta["rows"], "feedback_rows": meta["feedback_rows"], "metrics": meta["metrics"]}
