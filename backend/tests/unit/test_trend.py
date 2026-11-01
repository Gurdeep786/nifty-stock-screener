import pytest
from app.engine.trend_detector import TrendDetector


def test_strong_bullish_trend():
    res = TrendDetector.detect_trend(
        close=2500.0,
        ema_20=2400.0,
        ema_50=2300.0,
        ema_200=2100.0,
        ema_20_prior=2380.0,  # positive slope
        adx_14=32.0,          # strong trend
        plus_di=28.0,
        minus_di=12.0,
        rsi_14=65.0
    )
    assert res["trend_state"] == "STRONG_BULLISH"
    assert res["trend_score"] >= 90.0
    assert any("Bullish" in e for e in res["evidence"])


def test_strong_bearish_trend():
    res = TrendDetector.detect_trend(
        close=1800.0,
        ema_20=1900.0,
        ema_50=2050.0,
        ema_200=2200.0,
        ema_20_prior=1920.0,  # negative slope
        adx_14=35.0,
        plus_di=10.0,
        minus_di=30.0,
        rsi_14=32.0
    )
    assert res["trend_state"] == "STRONG_BEARISH"
    assert res["trend_score"] <= 20.0


def test_sideways_trend():
    res = TrendDetector.detect_trend(
        close=1000.0,
        ema_20=1005.0,
        ema_50=995.0,
        ema_200=1000.0,
        ema_20_prior=1005.0,
        adx_14=14.0,  # low ADX indicating absence of directional trend
        plus_di=18.0,
        minus_di=17.0,
        rsi_14=51.0
    )
    assert res["trend_state"] == "SIDEWAYS"
    assert res["trend_score"] == 50.0

