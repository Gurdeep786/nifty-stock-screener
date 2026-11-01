import pytest
import pandas as pd
from datetime import date, timedelta
from app.engine.liquidity_engine import LiquidityEngine, CRORE_INR


def test_liquidity_classification_tiers():
    assert LiquidityEngine.classify_liquidity_tier(150.0 * CRORE_INR) == "VERY_HIGH"
    assert LiquidityEngine.classify_liquidity_tier(50.0 * CRORE_INR) == "HIGH"
    assert LiquidityEngine.classify_liquidity_tier(10.0 * CRORE_INR) == "MODERATE"
    assert LiquidityEngine.classify_liquidity_tier(2.0 * CRORE_INR) == "LOW"
    assert LiquidityEngine.classify_liquidity_tier(0.5 * CRORE_INR) == "VERY_LOW"


def test_high_price_low_volume_stock_is_liquid():
    """
    A stock priced at ₹25,000 per share with only 40,000 shares traded daily
    has ₹100 Crores daily turnover and must be classified as VERY_HIGH liquidity!
    """
    dates = [date(2024, 1, 1) + timedelta(days=i) for i in range(25)]
    df = pd.DataFrame({
        "Date": dates,
        "Close": [25_000.0] * 25,
        "Volume": [40_000] * 25  # 25,000 * 40,000 = 1,000,000,000 INR = 100 Crores
    })

    liq = LiquidityEngine.compute_liquidity_metrics(df, min_turnover_cr=1.0)

    avg_turnover = liq["avg_turnover_20d"].iloc[-1]
    tier = liq["liquidity_tier"].iloc[-1]
    meets_min = liq["meets_minimum_liquidity"].iloc[-1]

    assert pytest.approx(avg_turnover, abs=1e-2) == 100.0 * CRORE_INR
    assert tier == "VERY_HIGH"
    assert bool(meets_min) is True
