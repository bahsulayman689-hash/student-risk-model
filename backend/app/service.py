"""Model loading, prediction, explanations, logging and monitoring."""
import json, threading, uuid
from datetime import datetime, timezone
import joblib, numpy as np, pandas as pd
from ml.features import FEATURE_NAMES, FEATURES
from app import config

LOG_COLS = ["prediction_id", "timestamp", *FEATURE_NAMES, "probability", "prediction", "risk_band", "model_version", "actual"]
_lock = threading.Lock()


def band(p: float) -> str:
    return "Low" if p < 0.35 else "Medium" if p < 0.65 else "High"


class Service:
    def __init__(self):
        self.load()

    def load(self):
        self.model = joblib.load(config.ARTIFACTS / "model.joblib")
        self.meta = json.loads((config.ARTIFACTS / "meta.json").read_text())

    # ---------- inference ----------
    def _frame(self, rows):
        return pd.DataFrame(rows)[FEATURE_NAMES].astype(float)

    def predict_proba(self, X: pd.DataFrame) -> np.ndarray:
        return self.model.predict_proba(X)[:, 1]

    def explain(self, row: dict, top=8):
        """Occlusion explanation: how much does the risk move if a feature is set to the typical (median) value?"""
        base = self.predict_proba(self._frame([row]))[0]
        variants = []
        for f in FEATURE_NAMES:
            r = dict(row); r[f] = self.meta["medians"][f]; variants.append(r)
        p = self.predict_proba(self._frame(variants))
        contrib = [{"feature": f, "label": FEATURES[f][0], "value": row[f], "impact": float(base - pi)}
                   for f, pi in zip(FEATURE_NAMES, p)]
        contrib.sort(key=lambda c: -abs(c["impact"]))
        return contrib[:top]

    def predict_one(self, row: dict, log=True):
        p = float(self.predict_proba(self._frame([row]))[0])
        out = {"prediction_id": uuid.uuid4().hex[:12], "probability": round(p, 4), "prediction": int(p >= 0.5),
               "risk_band": band(p), "model_version": self.meta["version"], "explanation": self.explain(row)}
        if log:
            self.log([row], [p], [out["prediction_id"]])
        return out

    def predict_batch(self, df: pd.DataFrame):
        X = self._frame(df.fillna({k: v[3] for k, v in FEATURES.items()}).to_dict("records"))
        p = self.predict_proba(X)
        ids = [uuid.uuid4().hex[:12] for _ in p]
        self.log(X.to_dict("records"), p, ids)
        return ids, p

    # ---------- predictive_log.csv ----------
    def log(self, rows, probs, ids):
        recs = [{"prediction_id": i, "timestamp": datetime.now(timezone.utc).isoformat(), **r,
                 "probability": round(float(p), 4), "prediction": int(p >= 0.5), "risk_band": band(float(p)),
                 "model_version": self.meta["version"], "actual": ""} for r, p, i in zip(rows, probs, ids)]
        with _lock:
            new = not config.LOG_PATH.exists()
            config.LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
            pd.DataFrame(recs, columns=LOG_COLS).to_csv(config.LOG_PATH, mode="a", header=new, index=False)

    def read_log(self) -> pd.DataFrame:
        if not config.LOG_PATH.exists():
            return pd.DataFrame(columns=LOG_COLS)
        with _lock:
            return pd.read_csv(config.LOG_PATH)

    def add_feedback(self, pid: str, actual: int) -> bool:
        with _lock:
            if not config.LOG_PATH.exists():
                return False
            df = pd.read_csv(config.LOG_PATH)
            m = df["prediction_id"] == pid
            if not m.any():
                return False
            df.loc[m, "actual"] = actual
            df.to_csv(config.LOG_PATH, index=False)
            return True

    # ---------- monitoring ----------
    @staticmethod
    def psi(ref_props, edges, values) -> float:
        cur = np.histogram(values, bins=np.array(edges))[0] / max(len(values), 1)
        r = np.clip(np.array(ref_props), 1e-4, None); c = np.clip(cur, 1e-4, None)
        return float(np.sum((c - r) * np.log(c / r)))

    def monitoring(self):
        log = self.read_log()
        n = len(log)
        res = {"total_predictions": n, "model_version": self.meta["version"], "train_metrics": self.meta["metrics"],
               "alerts": [], "drift": [], "daily": [], "band_counts": {}, "feedback": {"labelled": 0, "accuracy": None}}
        if n == 0:
            res["status"] = "no-data"; return res
        log["timestamp"] = pd.to_datetime(log["timestamp"], utc=True, format="ISO8601")
        res["band_counts"] = log["risk_band"].value_counts().to_dict()
        res["avg_probability"] = round(float(log["probability"].mean()), 4)
        res["positive_rate"] = round(float(log["prediction"].mean()), 4)
        d = log.groupby(log["timestamp"].dt.strftime("%Y-%m-%d")).agg(count=("probability", "size"), avg_risk=("probability", "mean")).reset_index()
        res["daily"] = [{"date": r["timestamp"], "count": int(r["count"]), "avg_risk": round(float(r["avg_risk"]), 4)} for _, r in d.tail(30).iterrows()]
        lab = log.dropna(subset=["actual"]); lab = lab[lab["actual"].astype(str) != ""]
        if len(lab):
            acc = float((lab["actual"].astype(float) == lab["prediction"]).mean())
            res["feedback"] = {"labelled": int(len(lab)), "accuracy": round(acc, 4)}
            if len(lab) >= 20 and acc < res["train_metrics"]["accuracy"] - 0.1:
                res["alerts"].append(f"Live accuracy {acc:.0%} is >10pts below training accuracy. Retrain recommended.")
        if n >= config.MIN_MONITOR_ROWS:
            recent = log.tail(1000)
            for f in FEATURE_NAMES:
                ref = self.meta["reference"][f]
                res["drift"].append({"feature": f, "label": FEATURES[f][0], "psi": round(self.psi(ref["props"], ref["edges"], recent[f].astype(float)), 4)})
            res["drift"].sort(key=lambda x: -x["psi"])
            hot = [x["label"] for x in res["drift"] if x["psi"] > config.PSI_ALERT]
            if hot:
                res["alerts"].append(f"Data drift detected (PSI > {config.PSI_ALERT}): {', '.join(hot[:5])}.")
        else:
            res["alerts"].append(f"Collecting data: drift checks start after {config.MIN_MONITOR_ROWS} predictions.")
        res["status"] = "attention" if any("drift" in a.lower() or "retrain" in a.lower() for a in res["alerts"]) else "healthy"
        return res
