import os, tempfile
import numpy as np, pandas as pd, pytest
from pathlib import Path

TMP = Path(tempfile.mkdtemp())
os.environ["ARTIFACT_DIR"] = str(TMP / "art")
os.environ["LOG_PATH"] = str(TMP / "predictive_log.csv")
os.environ["DATA_PATH"] = str(TMP / "data.csv")
os.environ["MIN_MONITOR_ROWS"] = "5"
os.environ["AUTH_DB"] = str(TMP / "auth.db")
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789"
PW = "correct-horse-battery"

from ml.features import FEATURE_NAMES, FEATURES, TARGET  # noqa: E402


def make_data(n=1500, seed=0):
    rng = np.random.default_rng(seed)
    df = pd.DataFrame({k: rng.uniform(v[1], v[2], n) for k, v in FEATURES.items()})
    z = 0.4 * df["stress_level_scale"] + 0.4 * df["burnout_score"] - 0.05 * df["attendance_rate"] + rng.normal(0, 1, n)
    df[TARGET] = (z > z.median()).astype(int)
    return df


@pytest.fixture(scope="session", autouse=True)
def trained():
    from ml.train import train
    data = make_data()
    data.insert(0, "student_id", [f"student-{i:04d}" for i in range(len(data))])
    data.to_csv(os.environ["DATA_PATH"], index=False)
    return train(os.environ["DATA_PATH"], None, os.environ["ARTIFACT_DIR"])


def _login(app, identifier, pw=PW):
    from fastapi.testclient import TestClient
    cl = TestClient(app)
    r = cl.post("/auth/login", json={"identifier": identifier, "password": pw})
    assert r.status_code == 200, r.text
    cl.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return cl


@pytest.fixture(scope="session")
def app_(trained):
    from app.main import app
    from app import auth
    for email, sid, role in [("admin@school.test", "ADM1", "admin"), ("teacher@school.test", "T001", "teacher"),
                             ("teacher2@school.test", "T002", "teacher"), ("counselor@school.test", "C001", "counselor")]:
        auth.create_user(email, sid, role.title(), role, PW)
    auth.create_user("student@school.test", "", "Student", "student", PW, "student-0000")
    return app


@pytest.fixture(scope="session")
def client(app_):  # signed in as admin so the original API tests keep working
    return _login(app_, "admin@school.test")


@pytest.fixture(scope="session")
def teacher(app_):
    return _login(app_, "T001")  # signs in by school ID


@pytest.fixture(scope="session")
def teacher2(app_):
    return _login(app_, "teacher2@school.test")


@pytest.fixture(scope="session")
def counselor(app_):
    return _login(app_, "counselor@school.test")


@pytest.fixture(scope="session")
def student(app_):
    return _login(app_, "student@school.test")


@pytest.fixture()
def anon(app_):
    from fastapi.testclient import TestClient
    return TestClient(app_)
