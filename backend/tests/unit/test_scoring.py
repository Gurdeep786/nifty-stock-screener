import pytest
from app.engine.scoring import TechnicalScoringEngine
from app.engine.liquidity_engine import CRORE_INR


def test_scoring_engine_opportunity_and_risk():
    scores = TechnicalScoringEngine.compute_all_scores(
        trend_score=90.0,
        rsi_14=62.0,            # Optimal momentum
        macd_hist=5.0,
        roc_10=4.0,
        rvol_20=2.2,            # Strong volume
        vol_percentile=85.0,
        vol_accel=1.3,
        is_bullish_expansion=True,
        avg_turnover_inr=50.0 * CRORE_INR,  # Highly liquid
        breakout_score=95.0,
        atr_pct=2.2,            # Ideal volatility
        dist_ema20_atr=1.2,     # Not overextended
        is_failed_breakout=False
    )

    assert scores["technical_opportunity_score"] >= 80.0
    assert scores["risk_score"] <= 35.0


def test_risk_score_increases_when_overextended():
    scores_normal = TechnicalScoringEngine.compute_all_scores(
        trend_score=80.0,
        rsi_14=60.0,
        macd_hist=2.0,
        roc_10=2.0,
        rvol_20=1.2,
        vol_percentile=60.0,
        vol_accel=1.0,
        is_bullish_expansion=False,
        avg_turnover_inr=50.0 * CRORE_INR,
        breakout_score=70.0,
        atr_pct=2.0,
        dist_ema20_atr=1.0,  # 1 ATR from EMA20
        is_failed_breakout=False
    )

    scores_overextended = TechnicalScoringEngine.compute_all_scores(
        trend_score=80.0,
        rsi_14=60.0,
        macd_hist=2.0,
        roc_10=2.0,
        rvol_20=1.2,
        vol_percentile=60.0,
        vol_accel=1.0,
        is_bullish_expansion=False,
        avg_turnover_inr=50.0 * CRORE_INR,
        breakout_score=70.0,
        atr_pct=2.0,
        dist_ema20_atr=3.8,  # Price is 3.8 ATRs above EMA20 (overextended)
        is_failed_breakout=False
    )

    assert scores_overextended["risk_score"] > scores_normal["risk_score"]

