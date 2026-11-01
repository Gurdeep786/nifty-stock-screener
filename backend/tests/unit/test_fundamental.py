import pytest
import numpy as np
import pandas as pd
from datetime import date
from unittest.mock import MagicMock

from app.fundamental.models import FundamentalMetrics, FundamentalProfile, FundamentalScore
from app.fundamental.services.metrics_service import FundamentalMetricsService
from app.fundamental.services.health_and_redflags_service import FinancialHealthAndRedFlagsService
from app.fundamental.services.fundamental_scoring_service import FundamentalScoringService
from app.fundamental.services.combined_research_service import CombinedResearchService
from app.models.screening import ScreeningResult


def test_fundamental_metrics_growth_and_ratios():
    """Verify YoY growth, margins, DuPont ratios, and cash conversion calculations."""
    mock_db = MagicMock()
    svc = FundamentalMetricsService(mock_db)

    # 1. Income Statement
    inc = {
        "Total Revenue": 1000.0,
        "Gross Profit": 400.0,
        "EBITDA": 300.0,
        "Operating Income": 250.0,
        "Net Income": 180.0,
        "Diluted EPS": 18.0
    }
    # 2. Balance Sheet
    bal = {
        "Total Assets": 1200.0,
        "Total Debt": 200.0,
        "Stockholders Equity": 800.0,
        "Current Assets": 500.0,
        "Current Liabilities": 250.0,
        "Inventory": 100.0
    }
    # 3. Cash Flow
    cf = {
        "Operating Cash Flow": 190.0,
        "Capital Expenditure": 50.0,
        "Free Cash Flow": 140.0
    }

    m = svc.compute_metrics_for_period(
        symbol="TESTCORP",
        period="FY24",
        statement_date=date(2024, 3, 31),
        period_type="ANNUAL",
        income_stmt=inc,
        balance_sheet=bal,
        cash_flow=cf
    )

    # Margins
    assert m.gross_margin == 40.0
    assert m.ebitda_margin == 30.0
    assert m.operating_margin == 25.0
    assert m.net_profit_margin == 18.0

    # Solvency & Liquidity
    # D/E = 200 / 800 = 0.25x
    assert m.debt_to_equity == 0.25
    # Current Ratio = 500 / 250 = 2.0x
    assert m.current_ratio == 2.0
    # Quick Ratio = (500 - 100) / 250 = 1.6x
    assert m.quick_ratio == 1.6

    # Profitability & Efficiency
    # ROE = 180 / 800 * 100 = 22.5%
    assert m.roe == 22.5
    # ROA = 180 / 1200 * 100 = 15.0%
    assert m.roa == 15.0

    # Cash conversion = 190 / 180 = 1.06x
    assert m.cash_conversion_ratio == 1.06
    assert m.free_cash_flow_crore == 140.0


def test_bank_specific_metrics_adaptation():
    """Verify banks do not have inappropriate manufacturing D/E or operating margins forced."""
    mock_db = MagicMock()
    svc = FundamentalMetricsService(mock_db)

    bank_profile = FundamentalProfile(
        symbol="TESTBANK",
        company_name="Test Bank Ltd",
        sector="Financial Services",
        industry="Banks - Diversified"
    )

    inc = {
        "Total Revenue": 5000.0,
        "Net Interest Income": 2000.0,
        "Net Income": 1200.0
    }
    bal = {
        "Total Assets": 40000.0,
        "Total Debt": 32000.0,  # Deposits are liabilities in banks
        "Stockholders Equity": 5000.0
    }

    m = svc.compute_metrics_for_period(
        symbol="TESTBANK",
        period="FY24",
        statement_date=date(2024, 3, 31),
        period_type="ANNUAL",
        income_stmt=inc,
        balance_sheet=bal,
        cash_flow={},
        profile=bank_profile
    )

    # Debt-to-Equity and Current Ratio MUST BE None for banks to avoid distortion
    assert m.debt_to_equity is None
    assert m.current_ratio is None
    # ROA = 1200 / 40000 * 100 = 3.0%
    assert m.roa == 3.0
    # ROE = 1200 / 5000 * 100 = 24.0%
    assert m.roe == 24.0


def test_evidence_based_red_flags():
    """Verify detection of critical red flags: high debt, cash burn, profit/cash divergence."""
    # Stressed company: High debt, negative CFO despite positive net profit
    stressed_metrics = FundamentalMetrics(
        symbol="STRESSED",
        period="FY24",
        statement_date=date(2024, 3, 31),
        period_type="ANNUAL",
        revenue_crore=500.0,
        revenue_growth_yoy=-12.0,  # Topline contraction
        net_profit_crore=50.0,
        operating_cash_flow_crore=-20.0,  # Divergence: profit positive but CFO negative
        free_cash_flow_crore=-150.0,
        debt_to_equity=3.2,  # Severe leverage
        interest_coverage=1.1,  # Critical interest coverage
        current_ratio=0.75  # Working capital deficit
    )

    flags = FinancialHealthAndRedFlagsService.evaluate_red_flags(stressed_metrics)
    assert len(flags) >= 5

    titles = [f["title"] for f in flags]
    assert "Severe Debt Exposure" in titles
    assert "Vulnerable Interest Coverage" in titles
    assert "Working Capital Deficit" in titles
    assert "Negative Operating Cash Flow" in titles
    assert "Sales Contraction" in titles


def test_fundamental_scoring_engine():
    """Verify 0-100 scoring, dynamic weight renormalisation, and category thresholds."""
    strong_metrics = FundamentalMetrics(
        symbol="STRONGCO",
        period="FY24",
        statement_date=date(2024, 3, 31),
        period_type="ANNUAL",
        revenue_growth_yoy=22.0,
        net_profit_growth_yoy=25.0,
        operating_margin=24.0,
        net_profit_margin=18.0,
        debt_to_equity=0.1,  # Virtually debt-free
        current_ratio=2.2,
        operating_cash_flow_crore=500.0,
        free_cash_flow_crore=350.0,
        cash_conversion_ratio=1.1,
        roe=26.0,
        pe_ratio=22.0
    )

    score = FundamentalScoringService.evaluate_fundamental_score(strong_metrics)
    assert score.fundamental_score >= 75.0
    assert score.category == "STRONG"
    assert score.fundamental_risk_score <= 30.0
    assert score.data_confidence_score == 100.0
    assert "Robust Topline/Bottomline Growth" in score.strengths
    assert "Conservative Balance Sheet / Low Debt" in score.strengths


def test_combined_technical_and_fundamental_matrix():
    """Verify 2x2 matrix classification combining technical momentum with business quality."""
    mock_db = MagicMock()
    svc = CombinedResearchService(mock_db)

    # 1. High Tech + High Fund => High Conviction
    mock_db.query.return_value.filter.return_value.order_by.return_value.first.side_effect = [
        ScreeningResult(symbol="ALPHA", final_score=85.0, risk_score=25.0, confidence_score=90.0, rank_category="MOMENTUM_BREAKOUT"),
        FundamentalScore(symbol="ALPHA", fundamental_score=82.0, fundamental_risk_score=20.0, data_confidence_score=95.0, category="STRONG")
    ]
    comb = svc.compute_combined_for_stock("ALPHA", date(2026, 10, 30))
    assert comb.matrix_category == "TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG"
    assert comb.combined_score == 83.5

    # 2. High Tech + Low Fund => Momentum Speculation
    mock_db.query.return_value.filter.return_value.order_by.return_value.first.side_effect = [
        ScreeningResult(symbol="BETA", final_score=78.0, risk_score=40.0, confidence_score=85.0, rank_category="BULLISH_TREND"),
        FundamentalScore(symbol="BETA", fundamental_score=35.0, fundamental_risk_score=75.0, data_confidence_score=90.0, category="WEAK")
    ]
    comb_beta = svc.compute_combined_for_stock("BETA", date(2026, 10, 30))
    assert comb_beta.matrix_category == "TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK"
    assert "Momentum Speculation" in comb_beta.summary_explanation

