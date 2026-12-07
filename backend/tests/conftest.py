import os, tempfile
import numpy as np, pandas as pd, pytest
from pathlib import Path

TMP = Path(tempfile.mkdtemp())
os.environ["ARTIFACT_DIR"] = str(TMP / "art")
os.environ["LOG_PATH"] = str(TMP / "predictive_log.csv")
os.environ["DATA_PATH"] = str(TMP / "data.csv")
os.environ["MIN_MONITOR_ROWS"] = "5"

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
    make_data().to_csv(os.environ["DATA_PATH"], index=False)
    return train(os.environ["DATA_PATH"], None, os.environ["ARTIFACT_DIR"])


@pytest.fixture(scope="session")
def client(trained):
    from fastapi.testclient import TestClient
    from app.main import app
    return TestClient(app)
