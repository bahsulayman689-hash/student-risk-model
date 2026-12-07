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

# ---- auth ----
AUTH_DB = Path(os.getenv("AUTH_DB", ROOT.parent / "data" / "auth.db"))
SECRET_KEY = os.getenv("SECRET_KEY", "")  # REQUIRED in production: long random string
TOKEN_HOURS = int(os.getenv("TOKEN_HOURS", "8"))
TEACHERS_SEE_WELLBEING = os.getenv("TEACHERS_SEE_WELLBEING", "false").lower() == "true"
BOOTSTRAP_ADMIN_EMAIL = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "")
BOOTSTRAP_ADMIN_PASSWORD = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
BOOTSTRAP_ADMIN_ID = os.getenv("BOOTSTRAP_ADMIN_ID", "ADMIN001")
MAX_FAILS, LOCK_MINUTES = 5, 15
