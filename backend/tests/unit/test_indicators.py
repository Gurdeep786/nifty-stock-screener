import pytest
import pandas as pd
import numpy as np
from app.engine.indicators import TechnicalIndicatorEngine


def test_ema_calculation():
    # Constant series has EMA equal to constant
    series = pd.Series([100.0] * 30)
    ema20 = TechnicalIndicatorEngine.calculate_ema(series, 20)
    assert pytest.approx(ema20.iloc[-1], abs=1e-4) == 100.0


def test_sma_calculation():
    series = pd.Series(list(range(1, 21)))  # 1 to 20
    sma20 = TechnicalIndicatorEngine.calculate_sma(series, 20)
    assert pytest.approx(sma20.iloc[-1], abs=1e-4) == 10.5


def test_rsi_range_and_extremes():
    # Monotonically increasing price should give RSI near 100
    increasing = pd.Series(np.linspace(100, 200, 50))
    rsi_inc = TechnicalIndicatorEngine.calculate_rsi(increasing, 14)
    assert rsi_inc.iloc[-1] > 95.0

    # Monotonically decreasing price should give RSI near 0
    decreasing = pd.Series(np.linspace(200, 100, 50))
    rsi_dec = TechnicalIndicatorEngine.calculate_rsi(decreasing, 14)
    assert rsi_dec.iloc[-1] < 5.0


def test_macd_signals():
    series = pd.Series(np.sin(np.linspace(0, 10, 60)) * 50 + 100)
    macd_res = TechnicalIndicatorEngine.calculate_macd(series, 12, 26, 9)
    assert "macd" in macd_res
    assert "signal" in macd_res
    assert "histogram" in macd_res
    # Histogram must equal MACD - Signal
    diff = macd_res["macd"] - macd_res["signal"]
    assert np.allclose(diff.dropna(), macd_res["histogram"].dropna(), atol=1e-5)


def test_atr_and_bollinger():
    high = pd.Series([105.0] * 30)
    low = pd.Series([95.0] * 30)
    close = pd.Series([100.0] * 30)

    atr_res = TechnicalIndicatorEngine.calculate_atr(high, low, close, 14)
    # TR is constant at 10.0
    assert pytest.approx(atr_res["atr"].iloc[-1], abs=1e-2) == 10.0
    assert pytest.approx(atr_res["atr_pct"].iloc[-1], abs=1e-2) == 10.0

    bb_res = TechnicalIndicatorEngine.calculate_bollinger_bands(close, 20, 2.0)
    assert pytest.approx(bb_res["middle"].iloc[-1], abs=1e-4) == 100.0
    assert pytest.approx(bb_res["bandwidth"].iloc[-1], abs=1e-4) == 0.0


def test_structural_levels_zero_lookahead():
    # Build prices with a massive spike on the final day
    high = pd.Series([100.0] * 20 + [500.0])  # Day 20 has High = 500
    low = pd.Series([90.0] * 20 + [80.0])

    levels = TechnicalIndicatorEngine.calculate_structural_levels(high, low)
    # The 20-day high for today (day 20) MUST NOT include today's 500.0!
    # It must equal 100.0 (the max of prior 20 days)
    res_today = levels["high_20d"].iloc[-1]
    assert res_today == 100.0, f"Expected 100.0 but got {res_today}. Look-ahead bias detected!"

