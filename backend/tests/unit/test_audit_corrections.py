import pytest
import numpy as np
import pandas as pd
from datetime import date, timedelta
from app.engine.trend_detector import TrendDetector
from app.engine.scoring import TechnicalScoringEngine
from app.engine.rejection_engine import RejectionEngine
from app.engine.liquidity_engine import CRORE_INR


def test_ema_slope_calculation_accuracy():
    """Verify EMA slope strictly compares prior EMA 20, not prior closing price."""
    close = 1000.0
    ema_20 = 980.0
    ema_20_prior = 975.0  # Slope should be ((980 - 975) / 975) * 100 = +0.513%

    res = TrendDetector.detect_trend(
        close=close,
        ema_20=ema_20,
        ema_50=950.0,
        ema_200=900.0,
        ema_20_prior=ema_20_prior,
        adx_14=28.0,
        plus_di=25.0,
        minus_di=15.0,
        rsi_14=60.0
    )
    expected_slope = round(((ema_20 - ema_20_prior) / ema_20_prior) * 100.0, 3)
    assert res["ema_slope_pct"] == expected_slope
    assert res["ema_slope_pct"] > 0.2
    assert "Positive (+0.51%)" in res["evidence"][1]


def test_missing_indicators_do_not_fabricate_momentum_points():
    """Verify missing RSI, MACD, and ROC return None without fabricating artificial scores."""
    score = TechnicalScoringEngine.calculate_momentum_score(
        rsi_14=None,
        macd_hist=None,
        roc_10=None
    )
    assert score is None

    score_partial = TechnicalScoringEngine.calculate_momentum_score(
        rsi_14=62.0,  # Bullish sweet spot (40 pts)
        macd_hist=None,
        roc_10=None
    )
    # Scales only against available weight (40/40 = 100%)
    assert score_partial == 100.0


def test_stale_market_data_rejection():
    """Verify market data older than max_stale_days is rejected with explicit reason."""
    reference_date = date(2025, 10, 30)
    stale_trading_date = date(2025, 10, 10)  # 20 days stale

    is_eligible, reason, confidence = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=stale_trading_date,
        avg_turnover_20d=5.0 * CRORE_INR,
        quality_status="CLEAN",
        atr_pct=2.5,
        is_active=True,
        status="ACTIVE",
        reference_date=reference_date,
        max_stale_days=7
    )
    assert is_eligible is False
    assert "Stale market data" in reason
    assert confidence <= 30.0


def test_turnover_liquidity_rejection():
    """Verify stock with low average turnover is rejected even if active."""
    is_eligible, reason, confidence = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=date(2025, 10, 30),
        avg_turnover_20d=0.2 * CRORE_INR,  # ₹20 Lakhs < ₹1.0 Cr
        quality_status="CLEAN",
        atr_pct=2.5,
        is_active=True,
        status="ACTIVE",
        min_turnover_cr=1.0
    )
    assert is_eligible is False
    assert "low liquidity" in reason.lower()

