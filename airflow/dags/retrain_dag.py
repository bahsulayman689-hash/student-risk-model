"""Daily monitoring + conditional retraining.
Checks the API's /monitoring report; retrains (base data + feedback rows from predictive_log.csv)
when drift or live-accuracy decay is detected, or when enough new feedback has piled up."""
import json, os, urllib.request
from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import BranchPythonOperator, PythonOperator
from airflow.operators.empty import EmptyOperator

API = os.getenv("SENTINEL_API", "http://api:8000")
MIN_NEW_FEEDBACK = int(os.getenv("MIN_NEW_FEEDBACK", "200"))


def _token():
    """Sign in with a dedicated admin service account (SENTINEL_ADMIN_ID / SENTINEL_ADMIN_PASSWORD)."""
    body = json.dumps({"identifier": os.environ["SENTINEL_ADMIN_ID"], "password": os.environ["SENTINEL_ADMIN_PASSWORD"]}).encode()
    req = urllib.request.Request(f"{API}/auth/login", data=body, method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())["token"]


def _call(path, method="GET"):
    req = urllib.request.Request(f"{API}{path}", method=method, data=b"" if method == "POST" else None, headers={"Authorization": f"Bearer {_token()}"})
    with urllib.request.urlopen(req, timeout=900) as r:
        return json.loads(r.read())


def check(**_):
    m = _call("/monitoring")
    needs = m["status"] == "attention" or m["feedback"]["labelled"] >= MIN_NEW_FEEDBACK
    return "retrain" if needs else "skip"


def retrain(**_):
    out = _call("/retrain", "POST")
    if out["metrics"]["auc"] < 0.85:
        raise ValueError(f"Retrained model AUC too low: {out['metrics']['auc']}")
    return out


with DAG("sentinel_retrain", start_date=datetime(2026, 1, 1), schedule="@daily", catchup=False,
         default_args={"retries": 1, "retry_delay": timedelta(minutes=5)}, tags=["ml", "monitoring"]) as dag:
    decide = BranchPythonOperator(task_id="check_monitoring", python_callable=check)
    train = PythonOperator(task_id="retrain", python_callable=retrain)
    skip = EmptyOperator(task_id="skip")
    decide >> [train, skip]
