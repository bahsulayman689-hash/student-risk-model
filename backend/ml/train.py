"""Train the at-risk model. Usage: python -m ml.train [--data PATH] [--log PATH]
Merges verified feedback rows from predictive_log.csv into the training data (retraining loop)."""
import argparse, json, time
from pathlib import Path
import joblib, numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import roc_auc_score, f1_score, accuracy_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from ml.features import FEATURE_NAMES, TARGET

ART = Path(__file__).resolve().parents[1] / "artifacts"


def load_training_frame(data_path, log_path=None):
    df = pd.read_csv(data_path, usecols=FEATURE_NAMES + [TARGET])
    n_feedback = 0
    if log_path and Path(log_path).exists():
        log = pd.read_csv(log_path)
        if "actual" in log.columns:
            fb = log.dropna(subset=["actual"])
            if len(fb):
                fb = fb[FEATURE_NAMES + ["actual"]].rename(columns={"actual": TARGET})
                df = pd.concat([df, fb.astype(float)], ignore_index=True)
                n_feedback = len(fb)
    return df, n_feedback


def train(data_path, log_path=None, out=ART, max_rows=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    df, n_fb = load_training_frame(data_path, log_path)
    if max_rows and len(df) > max_rows:
        df = df.sample(max_rows, random_state=42)
    X, y = df[FEATURE_NAMES], df[TARGET].astype(int)
    Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    model = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.08, max_leaf_nodes=48,
                                           l2_regularization=1.0, early_stopping=True, random_state=42)
    model.fit(Xtr, ytr)
    p = model.predict_proba(Xte)[:, 1]; pred = (p >= 0.5).astype(int)
    metrics = {"auc": roc_auc_score(yte, p), "accuracy": accuracy_score(yte, pred),
               "precision": precision_score(yte, pred), "recall": recall_score(yte, pred),
               "f1": f1_score(yte, pred)}
    sample = Xte.sample(min(3000, len(Xte)), random_state=1)
    pi = permutation_importance(model, sample, yte.loc[sample.index], scoring="roc_auc", n_repeats=3, random_state=1)
    importance = dict(sorted(zip(FEATURE_NAMES, pi.importances_mean.round(5).tolist()), key=lambda t: -t[1]))
    # reference distributions for drift (PSI): decile edges + proportions
    ref = {}
    for c in FEATURE_NAMES:
        edges = np.unique(np.quantile(Xtr[c], np.linspace(0, 1, 11)))
        edges[0], edges[-1] = -np.inf, np.inf
        props = np.histogram(Xtr[c], bins=edges)[0] / len(Xtr)
        ref[c] = {"edges": [float(e) for e in edges], "props": props.tolist()}
    meta = {"trained_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "rows": int(len(df)),
            "feedback_rows": int(n_fb), "metrics": {k: round(float(v), 4) for k, v in metrics.items()},
            "importance": importance, "medians": X.median().to_dict(), "reference": ref,
            "version": time.strftime("%Y%m%d%H%M%S")}
    joblib.dump(model, out / "model.joblib")
    (out / "meta.json").write_text(json.dumps(meta))
    return meta


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).resolve().parents[2] / "data" / "final_student_dataset.csv"))
    ap.add_argument("--log", default=str(Path(__file__).resolve().parents[2] / "data" / "predictive_log.csv"))
    a = ap.parse_args()
    m = train(a.data, a.log)
    print(json.dumps({k: m[k] for k in ("version", "rows", "feedback_rows", "metrics")}, indent=2))
