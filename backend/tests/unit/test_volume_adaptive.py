import pytest
import pandas as pd
import numpy as np
from datetime import date, timedelta
from app.engine.volume_engine import AdaptiveVolumeEngine


def test_synthetic_stock_a_vs_stock_b_rvol_invariance():
    """
    Mandatory test from Section 22.B:
    Stock A: 20-day historical avg volume = 1,000,000; current volume = 2,000,000.
    Stock B: 20-day historical avg volume = 50,000; current volume = 100,000.
    Both MUST return RVOL = 2.0.
    """
    dates = [date(2024, 1, 1) + timedelta(days=i) for i in range(25)]

    # Stock A: 20 sessions of 1,000,000 volume, then 2,000,000 today
    vol_a = [1_000_000] * 20 + [2_000_000]
    df_a = pd.DataFrame({
        "Date": dates[:21],
        "Open": [100.0] * 21,
        "Close": [102.0] * 21,
        "Volume": vol_a
    })

    # Stock B: 20 sessions of 50,000 volume, then 100,000 today
    vol_b = [50_000] * 20 + [100_000]
    df_b = pd.DataFrame({
        "Date": dates[:21],
        "Open": [500.0] * 21,
        "Close": [510.0] * 21,
        "Volume": vol_b
    })

    metrics_a = AdaptiveVolumeEngine.compute_volume_metrics(df_a)
    metrics_b = AdaptiveVolumeEngine.compute_volume_metrics(df_b)

    rvol_a = metrics_a["rvol_20"].iloc[-1]
    rvol_b = metrics_b["rvol_20"].iloc[-1]

    # Assertion: Both stocks return exactly RVOL = 2.0
    assert pytest.approx(rvol_a, abs=1e-4) == 2.0, f"Stock A RVOL is {rvol_a}"
    assert pytest.approx(rvol_b, abs=1e-4) == 2.0, f"Stock B RVOL is {rvol_b}"
    assert pytest.approx(rvol_a, abs=1e-4) == pytest.approx(rvol_b, abs=1e-4)

    # Both stocks must be classified as highly unusual or above normal activity
    assert metrics_a["activity_classification"].iloc[-1] in ["HIGH_UNUSUAL", "EXTREMELY_UNUSUAL"]
    assert metrics_b["activity_classification"].iloc[-1] in ["HIGH_UNUSUAL", "EXTREMELY_UNUSUAL"]


def test_volume_baseline_excludes_current_day():
    """Verify that today's massive volume does NOT inflate today's baseline SMA volume."""
    vol = [100_000] * 20 + [10_000_000]  # Today's volume is 100x spike
    df = pd.DataFrame({
        "Date": [date(2024, 1, 1) + timedelta(days=i) for i in range(21)],
        "Open": [100.0] * 21,
        "Close": [105.0] * 21,
        "Volume": vol
    })

    metrics = AdaptiveVolumeEngine.compute_volume_metrics(df)

    # Baseline 20d volume for today MUST be 100,000 (not including 10,000,000)
    baseline_today = metrics["vol_sma_20"].iloc[-1]
    assert baseline_today == 100_000.0, f"Expected 100,000 baseline but got {baseline_today}!"
    assert metrics["rvol_20"].iloc[-1] == 100.0


def test_volume_acceleration_and_expansion():
    # 5 sessions of volume expansion
    df = pd.DataFrame({
        "Date": [date(2024, 1, 1) + timedelta(days=i) for i in range(10)],
        "Open": [100.0, 102.0, 104.0, 106.0, 108.0, 110.0, 112.0, 114.0, 116.0, 118.0],
        "Close": [102.0, 104.0, 106.0, 108.0, 110.0, 112.0, 114.0, 116.0, 118.0, 120.0],
        "Volume": [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]
    })

    metrics = AdaptiveVolumeEngine.compute_volume_metrics(df)
    assert metrics["vol_expansion_bullish"].iloc[-1] is True or metrics["vol_expansion_bullish"].iloc[-1] == True
    assert metrics["consecutive_expansion_days"].iloc[-1] >= 5
    assert metrics["price_vol_relationship"].iloc[-1] == "RISING_PRICE_RISING_VOL"

