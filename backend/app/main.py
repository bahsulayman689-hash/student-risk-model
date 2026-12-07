import io
import pandas as pd
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from ml.features import FEATURES, FEATURE_NAMES
from ml.train import train
from app import config
from app.schemas import FeedbackIn, StudentFeatures
from app.service import Service, band

app = FastAPI(title="Student Risk AI", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
svc = Service()

@app.get("/")
def root():
    return {"name": "Student Risk AI", "docs": "/docs", "health": "/health"}
@app.get("/health")
def health():
    return {"status": "ok", "model_version": svc.meta["version"]}


@app.get("/model")
def model_info():
    m = svc.meta
    return {"version": m["version"], "trained_at": m["trained_at"], "rows": m["rows"], "feedback_rows": m["feedback_rows"],
            "metrics": m["metrics"], "importance": m["importance"],
            "features": [{"name": k, "label": v[0], "min": v[1], "max": v[2], "default": v[3], "group": v[4]} for k, v in FEATURES.items()]}


@app.post("/predict")
def predict(s: StudentFeatures):
    return svc.predict_one(s.model_dump())


@app.post("/predict/batch")
async def predict_batch(file: UploadFile = File(...)):
    try:
        df = pd.read_csv(io.BytesIO(await file.read()))
    except Exception:
        raise HTTPException(400, "Could not parse CSV")
    if len(df) == 0 or len(df) > 50000:
        raise HTTPException(400, "CSV must have between 1 and 50,000 rows")
    if not set(FEATURE_NAMES) & set(df.columns):
        raise HTTPException(400, "CSV has none of the expected feature columns")
    for c in FEATURE_NAMES:
        if c not in df.columns:
            df[c] = FEATURES[c][3]
    ids, p = svc.predict_batch(df[FEATURE_NAMES])
    out = df.assign(prediction_id=ids, probability=p.round(4), risk_band=[band(x) for x in p])
    summary = out["risk_band"].value_counts().to_dict()
    top = out.sort_values("probability", ascending=False).head(200)
    cols = [c for c in ("student_id",) if c in out.columns] + ["prediction_id", "probability", "risk_band"]
    return {"rows": len(out), "summary": summary, "top": top[cols].to_dict("records")}


@app.post("/feedback")
def feedback(f: FeedbackIn):
    if not svc.add_feedback(f.prediction_id, f.actual):
        raise HTTPException(404, "prediction_id not found")
    return {"ok": True}


@app.get("/monitoring")
def monitoring():
    return svc.monitoring()


@app.get("/log/recent")
def recent(n: int = 20):
    log = svc.read_log().tail(min(n, 200))
    return log[["prediction_id", "timestamp", "probability", "risk_band", "actual"]].fillna("").iloc[::-1].to_dict("records")


@app.post("/retrain")
def retrain(x_admin_key: str = Header(default="")):
    if config.ADMIN_KEY and x_admin_key != config.ADMIN_KEY:
        raise HTTPException(401, "Invalid admin key")
    meta = train(config.DATA_PATH, config.LOG_PATH, config.ARTIFACTS)
    svc.load()
    return {"version": meta["version"], "rows": meta["rows"], "feedback_rows": meta["feedback_rows"], "metrics": meta["metrics"]}