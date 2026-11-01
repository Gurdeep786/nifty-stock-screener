import pytest
from datetime import date
from app.engine.rejection_engine import RejectionEngine
from app.engine.liquidity_engine import CRORE_INR


def test_rejection_insufficient_history():
    is_eligible, reason, conf = RejectionEngine.evaluate_eligibility(
        total_sessions=18,  # Only 18 sessions
        latest_date=date(2024, 1, 20),
        avg_turnover_20d=10.0 * CRORE_INR,
        quality_status="CLEAN",
        atr_pct=2.0,
        is_active=True,
        status="ACTIVE"
    )
    assert is_eligible is False
    assert "Inadequate trading history" in reason


def test_rejection_low_liquidity():
    is_eligible, reason, conf = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=date(2024, 1, 20),
        avg_turnover_20d=0.3 * CRORE_INR,  # ₹30 Lakhs (< ₹1 Cr)
        quality_status="CLEAN",
        atr_pct=2.0,
        is_active=True,
        status="ACTIVE"
    )
    assert is_eligible is False
    assert "Extremely low liquidity" in reason


def test_rejection_suspended_stock():
    is_eligible, reason, conf = RejectionEngine.evaluate_eligibility(
        total_sessions=100,
        latest_date=date(2024, 1, 20),
        avg_turnover_20d=10.0 * CRORE_INR,
        quality_status="CLEAN",
        atr_pct=2.0,
        is_active=False,
        status="SUSPENDED"
    )
    assert is_eligible is False
    assert "SUSPENDED" in reason

