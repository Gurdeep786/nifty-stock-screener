import pytest
import numpy as np
import pandas as pd
from datetime import date, timedelta
from app.engine.trend_detector import TrendDetector
from app.engine.breakout_detector import BreakoutDetector
from app.engine.scoring import TechnicalScoringEngine
from app.engine.explainability import ExplainabilityEngine
from app.engine.rejection_engine import RejectionEngine
from app.engine.liquidity_engine import LiquidityEngine, CRORE_INR
from app.engine.indicators import TechnicalIndicatorEngine
from app.engine.intraday_engine import IntradayTechnicalEngine
from app.providers.intraday_base import NullIntradayDataProvider


def test_bullish_and_bearish_candidate_selection_separately():
    """Verify bullish and bearish opportunities are evaluated and scored symmetrically."""
    # Bullish stock profile
    bull_trend = TrendDetector.detect_trend(
        close=1500.0, ema_20=1480.0, ema_50=1420.0, ema_200=1300.0,
        ema_20_prior=1470.0, adx_14=30.0, plus_di=32.0, minus_di=12.0, rsi_14=62.0
    )
    bull_brk = BreakoutDetector.evaluate_breakout(
        high=1520.0, low=1470.0, close=1510.0, open_p=1475.0,
        resistance_20=1490.0, support_20=1380.0, resistance_50=1480.0, support_50=1350.0,
        rvol_20=2.2, atr_14=25.0
    )
    assert bull_trend["trend_state"] == "STRONG_BULLISH"
    assert bull_brk["breakout_state"] == "CONFIRMED_BREAKOUT"

    bull_scores = TechnicalScoringEngine.compute_all_scores(
        trend_score=bull_trend["bullish_trend_score"],
        rsi_14=62.0, macd_hist=8.5, roc_10=4.2, rvol_20=2.2, vol_percentile=88.0,
        vol_accel=1.4, is_bullish_expansion=True, avg_turnover_inr=50.0 * CRORE_INR,
        breakout_score=bull_brk["bullish_breakout_score"], atr_pct=2.2,
        dist_ema20_atr=1.2, is_failed_breakout=False, direction="BULLISH"
    )
    assert bull_scores["technical_opportunity_score"] >= 80.0
    assert bull_scores["risk_score"] <= 40.0

    # Bearish stock profile
    bear_trend = TrendDetector.detect_trend(
        close=800.0, ema_20=820.0, ema_50=860.0, ema_200=950.0,
        ema_20_prior=825.0, adx_14=32.0, plus_di=10.0, minus_di=34.0, rsi_14=38.0
    )
    bear_brk = BreakoutDetector.evaluate_breakout(
        high=825.0, low=790.0, close=795.0, open_p=820.0,
        resistance_20=900.0, support_20=815.0, resistance_50=920.0, support_50=830.0,
        rvol_20=2.5, atr_14=20.0
    )
    assert bear_trend["trend_state"] == "STRONG_BEARISH"
    assert bear_brk["breakout_state"] == "CONFIRMED_BREAKDOWN"

    bear_scores = TechnicalScoringEngine.compute_all_scores(
        trend_score=bear_trend["bearish_trend_score"],
        rsi_14=38.0, macd_hist=-6.2, roc_10=-5.1, rvol_20=2.5, vol_percentile=90.0,
        vol_accel=1.5, is_bullish_expansion=True, avg_turnover_inr=40.0 * CRORE_INR,
        breakout_score=bear_brk["bearish_breakdown_score"], atr_pct=2.8,
        dist_ema20_atr=-1.25, is_failed_breakout=False, direction="BEARISH"
    )
    assert bear_scores["technical_opportunity_score"] >= 80.0
    assert bear_scores["risk_score"] <= 40.0


def test_missing_indicators_and_dynamic_weight_renormalisation():
    """Verify missing components are omitted from weight sum and weights are renormalized."""
    custom_w = {
        "trend": 0.30,
        "momentum": 0.20,
        "volume": 0.20,
        "liquidity": 0.15,
        "breakout": 0.15
    }
    # When momentum is completely unavailable (None)
    scores = TechnicalScoringEngine.compute_all_scores(
        trend_score=80.0,
        rsi_14=None,
        macd_hist=None,
        roc_10=None,
        rvol_20=2.0,
        vol_percentile=85.0,
        vol_accel=1.2,
        is_bullish_expansion=True,
        avg_turnover_inr=50.0 * CRORE_INR,
        breakout_score=80.0,
        atr_pct=2.5,
        dist_ema20_atr=1.0,
        is_failed_breakout=False,
        custom_weights=custom_w
    )
    assert scores["momentum_score"] is None
    # Remaining weights = 0.30 + 0.20 + 0.15 + 0.15 = 0.80. Renormalized opp score is accurately scaled
    assert 75.0 <= scores["technical_opportunity_score"] <= 90.0
    assert "momentum" not in scores["active_weights"]


def test_insufficient_history_and_indicator_warmup():
    """Verify strict indicator warmup periods without artificial substitution."""
    dates = pd.date_range("2024-01-01", periods=40, freq="D")
    df = pd.DataFrame({
        "Date": dates,
        "Open": np.linspace(100, 140, 40),
        "High": np.linspace(105, 145, 40),
        "Low": np.linspace(95, 135, 40),
        "Close": np.linspace(102, 142, 40),
        "Volume": np.full(40, 100000)
    })
    ind = TechnicalIndicatorEngine.compute_all_indicators(df)

    # 40 candles: EMA 20 is valid, but EMA 50, EMA 100, EMA 200 MUST be NaN!
    assert pd.notnull(ind["ema_20"].iloc[-1])
    assert pd.isna(ind["ema_50"].iloc[-1])
    assert pd.isna(ind["ema_100"].iloc[-1])
    assert pd.isna(ind["ema_200"].iloc[-1])

    # 40 candles: 20d resistance is valid, but 50d resistance MUST be NaN!
    assert pd.notnull(ind["high_20d"].iloc[-1])
    assert pd.isna(ind["high_50d"].iloc[-1])


def test_turnover_genuine_20d_requirement():
    """Verify 20-day turnover strictly requires 20 sessions."""
    dates = pd.date_range("2024-01-01", periods=15, freq="D")
    df = pd.DataFrame({
        "Date": dates,
        "Close": np.full(15, 100.0),
        "Volume": np.full(15, 10000)
    })
    liq = LiquidityEngine.compute_liquidity_metrics(df)

    # 15 sessions: 5d and 10d averages exist, but 20d average MUST be NaN!
    assert pd.notnull(liq["avg_turnover_5d"].iloc[-1])
    assert pd.notnull(liq["avg_turnover_10d"].iloc[-1])
    assert pd.isna(liq["avg_turnover_20d"].iloc[-1])


def test_mismatched_trading_dates_rejection():
    """Verify temporal date misalignment immediately rejects the stock."""
    is_eligible, reason, confidence = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=date(2026, 10, 30),
        avg_turnover_20d=5.0 * CRORE_INR,
        quality_status="CLEAN",
        atr_pct=2.5,
        is_active=True,
        status="ACTIVE",
        is_aligned=False  # Price session doesn't match indicator date!
    )
    assert is_eligible is False
    assert "temporal mismatch" in reason.lower()
    assert confidence == 0.0


def test_missing_data_cannot_produce_confirmed_breakout():
    """Verify unconfirmed or missing critical inputs return UNCONFIRMED_DATA."""
    res = BreakoutDetector.evaluate_breakout(
        high=1100.0, low=1050.0, close=1095.0, open_p=1060.0,
        resistance_20=1080.0, support_20=1000.0, resistance_50=1120.0, support_50=980.0,
        rvol_20=None,  # RVOL missing!
        atr_14=20.0
    )
    assert res["breakout_state"] == "UNCONFIRMED_DATA"
    assert res["volume_confirmed"] is False
    assert res["breakout_score"] is None


def test_intraday_null_provider_refusal():
    """Verify unconfigured intraday provider refuses execution and explains requirement."""
    provider = NullIntradayDataProvider()
    assert provider.is_authorized() is False
    with pytest.raises(PermissionError) as exc_info:
        provider.get_intraday_candles("RELIANCE")
    assert "authorized live market data provider" in str(exc_info.value).lower()


def test_intraday_technical_engine_vwap_and_orb():
    """Verify genuine intraday technical calculations (VWAP & ORB)."""
    intraday_df = pd.DataFrame({
        "timestamp": pd.date_range("2026-10-30 09:15", periods=6, freq="5min"),
        "open": [100.0, 102.0, 104.0, 106.0, 108.0, 110.0],
        "high": [103.0, 105.0, 107.0, 109.0, 111.0, 112.0],
        "low": [99.0, 101.0, 103.0, 105.0, 107.0, 109.0],
        "close": [102.0, 104.0, 106.0, 108.0, 110.0, 111.0],
        "volume": [1000, 1500, 2000, 2500, 3000, 3500]
    })
    vwap = IntradayTechnicalEngine.calculate_vwap(intraday_df)
    assert len(vwap) == 6
    assert 100.0 <= vwap.iloc[-1] <= 112.0

    orb = IntradayTechnicalEngine.calculate_opening_range_breakout(intraday_df, opening_bars=3)
    assert orb["orb_high"] == 107.0  # Max high of first 3 bars
    assert orb["orb_low"] == 99.0    # Min low of first 3 bars
    assert orb["orb_status"] == "BULLISH_ORB_BREAKOUT"


def test_explainability_displays_na_for_missing_values():
    """Verify explainability engine displays 'N/A' for unavailable indicators without errors."""
    exp = ExplainabilityEngine.generate_selection_explanation(
        symbol="TESTSTOCK",
        opportunity_score=72.5,
        risk_score=25.0,
        trend_state="BULLISH",
        breakout_state="APPROACHING",
        rvol_20=None,
        turnover_cr=None,
        rsi_14=None,
        adx_14=None,
        pv_pattern=None,
        trend_evidence=["Trend aligned"],
        breakout_evidence=["Approaching resistance"],
        direction="BULLISH"
    )
    assert "N/A relative volume" in exp["summary"]
    assert exp["opportunity_score"] == 72.5
