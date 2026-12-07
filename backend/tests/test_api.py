import io
import pandas as pd
from ml.features import FEATURE_NAMES
from tests.conftest import make_data

HIGH = {"stress_level_scale": 10, "burnout_score": 10, "attendance_rate": 10}
LOW = {"stress_level_scale": 0, "burnout_score": 0, "attendance_rate": 100}


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_model_info(client):
    j = client.get("/model").json()
    assert len(j["features"]) == len(FEATURE_NAMES) and j["metrics"]["auc"] > 0.7


def test_predict_ordering_and_explanation(client):
    hi = client.post("/predict", json=HIGH).json()
    lo = client.post("/predict", json=LOW).json()
    assert hi["probability"] > lo["probability"]
    assert hi["risk_band"] in {"Low", "Medium", "High"} and len(hi["explanation"]) == 8


def test_predict_rejects_bad_input(client):
    assert client.post("/predict", json={"age": "abc"}).status_code == 422
    assert client.post("/predict", json={"age": 1e9}).status_code == 422


def test_feedback_loop_and_log(client):
    pid = client.post("/predict", json=HIGH).json()["prediction_id"]
    assert client.post("/feedback", json={"prediction_id": pid, "actual": 1}).json()["ok"]
    assert client.post("/feedback", json={"prediction_id": "nope", "actual": 1}).status_code == 404
    rec = client.get("/log/recent?n=50").json()
    assert any(r["prediction_id"] == pid and str(r["actual"]) in ("1", "1.0") for r in rec)


def test_batch(client):
    buf = io.StringIO(); make_data(40, seed=3)[FEATURE_NAMES].to_csv(buf, index=False)
    r = client.post("/predict/batch", files={"file": ("x.csv", buf.getvalue(), "text/csv")}).json()
    assert r["rows"] == 40 and sum(r["summary"].values()) == 40


def test_batch_bad_csv(client):
    r = client.post("/predict/batch", files={"file": ("x.csv", "foo,bar\n1,2\n", "text/csv")})
    assert r.status_code == 400


def test_monitoring(client):
    for _ in range(6):
        client.post("/predict", json=HIGH)
    m = client.get("/monitoring").json()
    assert m["total_predictions"] >= 6 and len(m["drift"]) == len(FEATURE_NAMES)
    assert m["feedback"]["labelled"] >= 1


def test_retrain_uses_feedback(client):
    r = client.post("/retrain").json()
    assert r["feedback_rows"] >= 1 and r["metrics"]["auc"] > 0.7
    assert client.get("/health").json()["model_version"] == r["version"]


def test_preview_is_not_logged(client):
    before = client.get("/monitoring").json()["total_predictions"]
    client.post("/predict?log=false", json=HIGH)
    assert client.get("/monitoring").json()["total_predictions"] == before


def test_recommend_lowers_risk(client):
    r = client.post("/recommend", json={"stress_level_scale": 6, "burnout_score": 6, "attendance_rate": 50}).json()
    assert r["actions"] and all(a["reduction"] > 0 for a in r["actions"])
    assert r["actions"] == sorted(r["actions"], key=lambda a: -a["reduction"])


def test_root(client):
    assert client.get("/").json()["docs"] == "/docs"
