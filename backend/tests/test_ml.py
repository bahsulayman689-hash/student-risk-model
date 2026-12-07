import numpy as np
from app.service import Service, band
from ml.features import FEATURE_NAMES


def test_band_thresholds():
    assert band(0.1) == "Low" and band(0.5) == "Medium" and band(0.9) == "High"


def test_psi_zero_for_identical_and_positive_for_shift():
    rng = np.random.default_rng(0)
    base = rng.normal(0, 1, 5000)
    edges = np.quantile(base, np.linspace(0, 1, 11)); edges[0], edges[-1] = -np.inf, np.inf
    props = np.histogram(base, bins=edges)[0] / len(base)
    assert Service.psi(props, edges, base) < 1e-6
    assert Service.psi(props, edges, base + 2) > 0.25


def test_feature_list_excludes_leaky_columns():
    for bad in ("pass_rate", "final_score_pct", "needs_help_score", "at_risk", "gender_encoded"):
        assert bad not in FEATURE_NAMES
