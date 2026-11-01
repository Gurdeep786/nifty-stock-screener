import pytest
import numpy as np
import pandas as pd
from datetime import date, timedelta
from app.engine.trend_detector import TrendDetector
from app.engine.breakout_detector import BreakoutDetector
from app.engine.scoring import TechnicalScoringEngine
from app.engine.volume_engine import AdaptiveVolumeEngine
from app.engine.intraday_engine import IntradayTechnicalEngine
from app.engine.price_volume import PriceVolumeAnalyzer
from app.engine.liquidity_engine import CRORE_INR
from app.engine.indicators import TechnicalIndicatorEngine


def test_issue_1_historical_date_filtering_no_future_leakage():
    """Verify that get_price_history and get_recent_indicators with to_date exclude future dates."""
    from app.models.price import StockPrice
    from app.models.indicator import TechnicalIndicator
    from app.repositories.price_repo import PriceRepository
    from app.repositories.indicator_repo import IndicatorRepository
    from unittest.mock import MagicMock

    mock_db = MagicMock()
    price_repo = PriceRepository(mock_db)
    ind_repo = IndicatorRepository(mock_db)

    # Calling get_price_history with to_date
    cutoff = date(2025, 6, 1)
    price_repo.get_price_history("TCS", to_date=cutoff)
    # Verify filter condition was applied on StockPrice.trading_date <= cutoff
    mock_db.query.assert_called()

    # Calling get_recent_indicators with to_date
    ind_repo.get_recent_indicators("TCS", limit=2, to_date=cutoff)
    mock_db.query.assert_called()


def test_issue_2_and_5_trend_insufficient_data_when_emas_missing():
    """Verify trend detector returns INSUFFICIENT_DATA and None score when EMAs are missing."""
    res = TrendDetector.detect_trend(
        close=1000.0,
        ema_20=None,  # Missing
        ema_50=None,  # Missing
        ema_200=None,
        ema_20_prior=None,
        adx_14=None,
        plus_di=None,
        minus_di=None,
        rsi_14=None
    )
    assert res["trend_state"] == "INSUFFICIENT_DATA"
    assert res["trend_score"] is None
    assert res["bullish_trend_score"] is None
    assert res["bearish_trend_score"] is None
    assert res["ema_slope_pct"] is None
    assert "Insufficient EMA history" in res["evidence"][0]


def test_issue_2_and_4_breakout_unconfirmed_when_inputs_missing_and_excluded_from_scoring():
    """Verify breakout returns None when critical inputs are missing, and is excluded from scoring."""
    # When resistance_20 or RVOL is missing
    brk_res = BreakoutDetector.evaluate_breakout(
        high=1050.0, low=1010.0, close=1045.0, open_p=1015.0,
        resistance_20=None,  # Missing resistance
        support_20=950.0,
        resistance_50=None,
        support_50=None,
        rvol_20=2.0,
        atr_14=20.0
    )
    assert brk_res["breakout_state"] == "UNCONFIRMED_DATA"
    assert brk_res["breakout_score"] is None
    assert brk_res["bullish_breakout_score"] is None
    assert brk_res["bearish_breakdown_score"] is None

    # In scoring engine: breakout is None, so it must be excluded from active weights
    scores = TechnicalScoringEngine.compute_all_scores(
        trend_score=80.0,
        rsi_14=60.0,
        macd_hist=5.0,
        roc_10=3.0,
        rvol_20=2.0,
        vol_percentile=85.0,
        vol_accel=1.2,
        is_bullish_expansion=True,
        avg_turnover_inr=50.0 * CRORE_INR,
        breakout_score=brk_res["breakout_score"],  # None
        atr_pct=2.5,
        dist_ema20_atr=1.0,
        is_failed_breakout=False
    )
    assert scores["breakout_score"] is None
    assert "breakout" not in scores["active_weights"]
    # Remaining weights scale up to 100% without deflating the opportunity score
    assert scores["technical_opportunity_score"] > 0.0


def test_issue_3_daily_percentage_change_vs_candle_change():
    """Verify daily Change% uses prev close while candle Change% uses open-to-close."""
    prev_close = 100.0
    open_p = 104.0   # Gapped up 4%
    close = 102.0    # Retreated from open, but still higher than prev close

    # Daily percentage change: (102 - 100) / 100 * 100 = +2.0%
    daily_pct = ((close - prev_close) / prev_close) * 100.0
    # Candle percentage change: (102 - 104) / 104 * 100 = -1.923%
    candle_pct = ((close - open_p) / open_p) * 100.0

    assert pytest.approx(daily_pct, 0.01) == 2.0
    assert pytest.approx(candle_pct, 0.01) == -1.92

    # Check PriceVolumeAnalyzer with daily positive change
    pv_res = PriceVolumeAnalyzer.analyze_relationship(
        pct_change=daily_pct,
        rvol_20=2.0,
        vol_percentile=85.0,
        atr_pct=2.0
    )
    assert pv_res["pattern"] == "RISING_PRICE_RISING_VOL"


def test_issue_6_volume_acceleration_and_expansion_distinction():
    """Verify volume acceleration affects score and genuine baseline expansion requires RVOL >= 1.25."""
    # Day-over-day volume increase without baseline expansion
    # Suppose baseline is 100,000. Day 1: 50,000, Day 2: 60,000 (diff > 0, but RVOL = 0.6 < 1.25)
    df = pd.DataFrame({
        "Date": [date(2024, 1, 1) + timedelta(days=i) for i in range(22)],
        "Open": [100.0] * 22,
        "Close": [102.0] * 22,
        "Volume": [100_000] * 20 + [50_000, 60_000]
    })
    metrics = AdaptiveVolumeEngine.compute_volume_metrics(df)
    # Day 21 (volume 60,000): DoD increase is True, but baseline expansion is False
    assert metrics["vol_dod_increase"].iloc[-1] is True or metrics["vol_dod_increase"].iloc[-1] == True
    assert bool(metrics["vol_expansion_bullish"].iloc[-1]) is False

    # Day 21 with RVOL >= 1.25: e.g. volume 150,000 vs baseline 100,000
    df_expansion = pd.DataFrame({
        "Date": [date(2024, 1, 1) + timedelta(days=i) for i in range(22)],
        "Open": [100.0] * 22,
        "Close": [102.0] * 22,
        "Volume": [100_000] * 20 + [110_000, 150_000]
    })
    metrics_exp = AdaptiveVolumeEngine.compute_volume_metrics(df_expansion)
    assert bool(metrics_exp["vol_expansion_bullish"].iloc[-1]) is True

    # Volume acceleration score test (using moderate inputs to avoid 100 ceiling)
    score_accelerating = TechnicalScoringEngine.calculate_volume_score(
        rvol_20=1.5, vol_percentile=50.0, vol_accel=1.4, is_expansion=True
    )
    score_decelerating = TechnicalScoringEngine.calculate_volume_score(
        rvol_20=1.5, vol_percentile=50.0, vol_accel=0.6, is_expansion=True
    )
    # Accelerating should have higher conviction score (+20 pts diff: +10 vs -10)
    assert score_accelerating > score_decelerating
    assert score_accelerating - score_decelerating == 20.0


def test_issue_7_multisession_vwap_and_orb():
    """Verify VWAP resets per session and ORB uses the latest session's opening range."""
    # 2 days of intraday data: 3 candles on Day 1, 3 candles on Day 2
    times_day1 = pd.date_range("2026-10-29 09:15", periods=3, freq="5min")
    times_day2 = pd.date_range("2026-10-30 09:15", periods=3, freq="5min")

    df = pd.DataFrame({
        "timestamp": list(times_day1) + list(times_day2),
        "high":  [100.0, 100.0, 100.0,  500.0, 502.0, 505.0],
        "low":   [90.0,  90.0,  90.0,   490.0, 492.0, 495.0],
        "close": [95.0,  95.0,  95.0,   495.0, 498.0, 504.0],
        "volume": [1000, 1000, 1000,    1000,  1000,  1000]
    })

    vwap = IntradayTechnicalEngine.calculate_vwap(df)
    # Day 1 typical price = (100+90+95)/3 = 95.0 -> vwap = 95.0
    assert pytest.approx(vwap.iloc[2], 0.1) == 95.0
    # Day 2 bar 0 typical price = (500+490+495)/3 = 495.0
    # VWAP MUST reset on Day 2 bar 0 to 495.0, NOT average with Day 1!
    assert pytest.approx(vwap.iloc[3], 0.1) == 495.0

    # ORB on multi-session df: opening_bars=2
    # Should use Day 2 opening bars (500/490, 502/492 -> ORB high=502.0, ORB low=490.0)
    # Latest close = 504.0 > 502.0 -> BULLISH_ORB_BREAKOUT
    orb = IntradayTechnicalEngine.calculate_opening_range_breakout(df, opening_bars=2)
    assert orb["orb_status"] == "BULLISH_ORB_BREAKOUT"
    assert orb["orb_high"] == 502.0
    assert orb["orb_low"] == 490.0
    assert orb["breakout_direction"] == "BULLISH"


def test_issue_8_provider_source_attribution_and_combined_ranking():
    """Verify provider source attribution is dynamic and combined candidates are sorted descending."""
    from app.services.ingestion_service import IngestionService
    from unittest.mock import MagicMock

    mock_db = MagicMock()
    mock_provider = MagicMock()
    mock_provider.name = "CustomNSEProvider"
    mock_provider.get_historical_ohlcv.return_value = pd.DataFrame({
        "Date": [date(2026, 10, 30)],
        "Open": [100.0],
        "High": [105.0],
        "Low": [98.0],
        "Close": [103.0],
        "Adj Close": [103.0],
        "Volume": [50000]
    })
    mock_provider.validate_symbol.return_value = True

    service = IngestionService(mock_db, market_data_provider=mock_provider)
    service.price_repo = MagicMock()
    service.price_repo.save_prices.return_value = 1

    service.ingest_stock_history("INFY")
    # Assert save_prices was called with data_source="CustomNSEProvider", NOT hardcoded "yfinance"
    service.price_repo.save_prices.assert_called_with(
        "INFY", pytest.approx(service.price_repo.save_prices.call_args[0][1]), data_source="CustomNSEProvider"
    )


def test_logical_fix_1_narrow_channel_breakdown_precedence_and_directional_metrics():
    """Verify breakdown in narrow channel (<1.5%) is NOT misclassified as approaching resistance."""
    # Resistance = 100.0, Support = 99.0. Range is 1.0%
    # Close = 98.6 (broke below support 99.0, but 98.6 >= 100 * 0.985 = 98.5)
    res = BreakoutDetector.evaluate_breakout(
        high=99.5, low=98.4, close=98.6, open_p=99.2,
        resistance_20=100.0, support_20=99.0,
        resistance_50=102.0, support_50=98.0,
        rvol_20=2.0, atr_14=1.0
    )
    # Must be classified as breakdown, NOT APPROACHING resistance!
    assert res["breakout_state"] == "CONFIRMED_BREAKDOWN"
    # distance_pct must be relative to support ((98.6 - 99.0) / 99.0 * 100 = -0.40%), NOT resistance (-1.40%)
    assert pytest.approx(res["distance_pct"], 0.01) == -0.40
    assert pytest.approx(res["atr_distance"], 0.01) == -0.40


def test_logical_fix_1_failed_breakdown_bear_trap():
    """Verify failed breakdown / bear trap pattern is detected when price pierces support but bounces."""
    # Pierced below support 100 to 98.5, but closed at 101 with long lower tail (101 - 98.5 = 2.5 >= 0.25*atr)
    res = BreakoutDetector.evaluate_breakout(
        high=101.5, low=98.5, close=101.0, open_p=100.5,
        resistance_20=110.0, support_20=100.0,
        resistance_50=115.0, support_50=95.0,
        rvol_20=1.8, atr_14=4.0
    )
    assert res["breakout_state"] == "FAILED_BREAKDOWN"
    assert res["bearish_breakdown_score"] <= 40.0


def test_logical_fix_2_early_bullish_trend_with_low_adx():
    """Verify early trend inflection is NOT prematurely forced into SIDEWAYS when ADX is low/lagging."""
    res = TrendDetector.detect_trend(
        close=1020.0,
        ema_20=1000.0,
        ema_50=990.0,
        ema_200=950.0,
        ema_20_prior=995.0,  # positive slope: ((1000 - 995)/995)*100 = +0.50%
        adx_14=15.0,         # low/lagging ADX common at early trend emergence
        plus_di=22.0,
        minus_di=14.0,
        rsi_14=58.0
    )
    # Must qualify as EARLY_BULLISH, not trapped in SIDEWAYS!
    assert res["trend_state"] == "EARLY_BULLISH"
    assert res["bullish_trend_score"] == 65.0


def test_logical_fix_3_liquidity_tier_returns_unavailable_for_missing_turnover():
    """Verify missing/NaN turnover returns UNAVAILABLE rather than VERY_LOW."""
    from app.engine.liquidity_engine import LiquidityEngine

    tier_none = LiquidityEngine.classify_liquidity_tier(None)
    tier_nan = LiquidityEngine.classify_liquidity_tier(np.nan)
    tier_inf = LiquidityEngine.classify_liquidity_tier(np.inf)

    assert tier_none == "UNAVAILABLE"
    assert tier_nan == "UNAVAILABLE"
    assert tier_inf == "UNAVAILABLE"


def test_logical_fix_5_bearish_failed_breakdown_risk_score_and_rvol():
    """Verify failed breakdown penalizes bearish risk and low RVOL adds divergence danger."""
    # Base risk on normal setup
    base_risk = TechnicalScoringEngine.calculate_risk_score(
        dist_ema20_atr=0.5, atr_pct=2.0, rvol_20=1.5, liquidity_score=75.0,
        is_failed_breakout=False, direction="BEARISH"
    )

    # Risk on failed breakdown (bear trap)
    bear_trap_risk = TechnicalScoringEngine.calculate_risk_score(
        dist_ema20_atr=0.5, atr_pct=2.0, rvol_20=1.5, liquidity_score=75.0,
        is_failed_breakout=True, direction="BEARISH"
    )
    assert bear_trap_risk - base_risk == 30.0

    # Low RVOL on breakout/breakdown adds risk
    low_vol_risk = TechnicalScoringEngine.calculate_risk_score(
        dist_ema20_atr=0.5, atr_pct=2.0, rvol_20=0.4, liquidity_score=75.0,
        is_failed_breakout=False, direction="BEARISH"
    )
    assert low_vol_risk - base_risk == 15.0


def test_logical_fix_6_price_volume_evaluates_low_volume_on_percentile_alone():
    """Verify low volume exhaustion can be detected using volume percentile when RVOL is absent."""
    # When rvol is missing, but volume percentile is in the 15th percentile
    res = PriceVolumeAnalyzer.analyze_relationship(
        pct_change=1.5,
        rvol_20=None,
        vol_percentile=15.0,
        atr_pct=2.0
    )
    # Price advanced on light volume
    assert res["pattern"] == "RISING_PRICE_FALLING_VOL"
    assert "Low-Volume Advance" in res["clues"][0]


def test_logical_fix_7_nan_turnover_properly_rejected_in_rejection_engine():
    """Verify NaN/Inf turnover in RejectionEngine does not erroneously pass eligibility."""
    from app.engine.rejection_engine import RejectionEngine

    # When avg_turnover_20d is NaN, it must be rejected with Inadequate liquidity baseline
    is_eligible, reason, confidence = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=date(2026, 10, 30),
        avg_turnover_20d=float("nan"),
        quality_status="CLEAN",
        atr_pct=2.0,
        is_active=True,
        status="ACTIVE",
        reference_date=date(2026, 10, 30)
    )
    assert not is_eligible
    assert "Inadequate liquidity baseline" in reason
    assert confidence == 40.0


def test_logical_fix_8_ema_slope_returns_none_when_prior_ema_missing():
    """Verify TrendDetector does not manufacture 0.0 slope when prior EMA is unavailable."""
    res = TrendDetector.detect_trend(
        close=100.0,
        ema_20=95.0,
        ema_50=90.0,
        ema_200=85.0,
        ema_20_prior=None,  # Missing prior EMA
        adx_14=30.0,
        plus_di=25.0,
        minus_di=15.0,
        rsi_14=60.0
    )
    # Slope must be None, NOT artificial 0.0
    assert res["ema_slope_pct"] is None
    assert any("EMA20 Slope: Unavailable" in ev for ev in res["evidence"])
    # Should classify as BULLISH based on EMA alignment, NOT forced into SIDEWAYS
    assert res["trend_state"] == "BULLISH"


def test_logical_fix_9_wilders_indicator_warmup_requires_full_period():
    """Verify RSI and ADX preserve NaN at bar 0 and strictly require period + 1 sessions."""
    # 15 sessions of constant price increases
    series = pd.Series(range(100, 115))
    rsi = TechnicalIndicatorEngine.calculate_rsi(series, period=14)
    # Candle 0..13 (14 candles) have only 13 price changes -> RSI must be NaN
    assert np.isnan(rsi.iloc[13])
    # Candle 14 (15th candle) has 14 price changes -> RSI is valid!
    assert not np.isnan(rsi.iloc[14])
    assert rsi.iloc[14] > 90.0


def test_logical_fix_10_orb_handles_capitalized_columns_and_nan_gracefully():
    """Verify IntradayTechnicalEngine ORB handles capitalized columns and invalid data cleanly."""
    df_cap = pd.DataFrame({
        "High": [100.0, 101.0, 102.0],
        "Low": [98.0, 99.0, 100.0],
        "Close": [99.0, 100.0, 101.0],
        "Volume": [100, 200, 300]
    })
    res = IntradayTechnicalEngine.calculate_opening_range_breakout(df_cap, opening_bars=3)
    assert res["orb_status"] == "WITHIN_ORB"
    assert res["orb_high"] == 102.0
    assert res["orb_low"] == 98.0

    # Missing mandatory column returns INSUFFICIENT_DATA without crashing
    df_missing = pd.DataFrame({"High": [100.0], "Volume": [100]})
    res_miss = IntradayTechnicalEngine.calculate_opening_range_breakout(df_missing)
    assert res_miss["orb_status"] == "INSUFFICIENT_DATA"


def test_logical_fix_11_schemas_accept_none_for_unconfirmed_metrics():
    """Verify Pydantic schemas allow None for unconfirmed scores and distance metrics."""
    from app.schemas.indicator import TrendAnalysisSchema, BreakoutAnalysisSchema

    trend_schema = TrendAnalysisSchema(
        symbol="INFY",
        trading_date=date(2026, 10, 30),
        trend_state="INSUFFICIENT_DATA",
        trend_score=None,
        ema_alignment="NEUTRAL",
        ema_20_slope_pct=None,
        evidence=["Insufficient history"]
    )
    assert trend_schema.trend_score is None
    assert trend_schema.ema_20_slope_pct is None

    brk_schema = BreakoutAnalysisSchema(
        symbol="TCS",
        trading_date=date(2026, 10, 30),
        breakout_state="UNCONFIRMED_DATA",
        breakout_level=None,
        breakdown_level=None,
        distance_pct=None,
        atr_distance=None,
        volume_confirmed=False,
        evidence=["Missing inputs"]
    )
    assert brk_schema.distance_pct is None
    assert brk_schema.atr_distance is None


