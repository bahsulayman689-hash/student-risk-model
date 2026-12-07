import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = Path(os.getenv("ARTIFACT_DIR", ROOT / "artifacts"))
DATA_PATH = Path(os.getenv("DATA_PATH", ROOT.parent / "data" / "final_student_dataset.csv"))
LOG_PATH = Path(os.getenv("LOG_PATH", ROOT.parent / "data" / "predictive_log.csv"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
ADMIN_KEY = os.getenv("ADMIN_KEY", "")  # if set, /retrain requires header X-Admin-Key
PSI_ALERT = float(os.getenv("PSI_ALERT", "0.25"))
MIN_MONITOR_ROWS = int(os.getenv("MIN_MONITOR_ROWS", "30"))
