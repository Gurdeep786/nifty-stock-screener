import pytest
from datetime import date, datetime, timezone
from app.core.database import SessionLocal, init_db
from app.ownership.models import (
    ShareholdingPattern, DisclosedShareholder, OwnershipScore,
    MarketInstitutionalCashFlow, QuadFactorResearchResult
)
from app.ownership.services.shareholding_service import ShareholdingService
from app.ownership.services.foreign_flow_service import ForeignMoneyFlowService
from app.ownership.services.promoter_pledge_service import PromoterPledgeService
from app.ownership.services.ownership_scoring_service import OwnershipScoringService
from app.ownership.services.quad_factor_research_service import QuadFactorResearchService
from app.ownership.services.ownership_orchestrator import OwnershipOrchestrator


@pytest.fixture(scope="module")
def db_session():
    init_db()
    session = SessionLocal()
    yield session
    session.close()


def test_percentage_points_change_calculation():
    """Verifies that shareholding changes are strictly percentage points (pp), not percentage growth."""
    p_prev = ShareholdingPattern(
        symbol="TESTCO",
        period="Q1FY25",
        filing_date=date(2024, 6, 30),
        promoter_holding=50.00,
        fii_holding=20.00,
        dii_holding=15.00,
        mutual_funds_holding=8.00,
        insurance_holding=5.00,
        banks_fi_holding=2.00,
        government_holding=0.00,
        public_holding=15.00,
        others_holding=0.00,
        promoter_pledged_pct=5.00,
        promoter_pledged_total_pct=2.50,
        total_foreign_investors_count=100,
        total_dii_count=50
    )

    p_curr = ShareholdingPattern(
        symbol="TESTCO",
        period="Q2FY25",
        filing_date=date(2024, 9, 30),
        promoter_holding=50.50,  # +0.50 pp
        fii_holding=22.00,       # +2.00 pp (Not 10% growth!)
        dii_holding=14.50,       # -0.50 pp
        mutual_funds_holding=8.20,
        insurance_holding=4.80,
        banks_fi_holding=1.50,
        government_holding=0.00,
        public_holding=13.00,
        others_holding=0.00,
        promoter_pledged_pct=4.00, # -1.00 pp
        promoter_pledged_total_pct=2.02,
        total_foreign_investors_count=110,
        total_dii_count=48
    )

    changes = ShareholdingService.calculate_changes_pp(p_curr, p_prev)

    assert changes["fii_change_pp"] == 2.00, f"Expected +2.00 pp change, got {changes['fii_change_pp']}"
    assert changes["dii_change_pp"] == -0.50
    assert changes["promoter_change_pp"] == 0.50
    assert changes["pledge_change_pp"] == -1.00


def test_foreign_money_flow_classification_and_consecutive_quarters():
    """Verifies standard foreign institutional flow categories and multi-quarter persistence."""
    # 1. Strong accumulation
    cat1, rat1 = ForeignMoneyFlowService.classify_foreign_flow(
        fii_change_pp=1.20, consecutive_quarters=2, latest_holding=24.50
    )
    assert cat1 == "STRONG_FOREIGN_ACCUMULATION"
    assert "consecutive quarters" in rat1

    # 2. Moderate accumulation
    cat2, rat2 = ForeignMoneyFlowService.classify_foreign_flow(
        fii_change_pp=0.45, consecutive_quarters=1, latest_holding=18.00
    )
    assert cat2 == "FOREIGN_ACCUMULATION"

    # 3. Holding stable
    cat3, rat3 = ForeignMoneyFlowService.classify_foreign_flow(
        fii_change_pp=0.05, consecutive_quarters=0, latest_holding=15.20
    )
    assert cat3 == "FOREIGN_HOLDING_STABLE"

    # 4. Distribution
    cat4, rat4 = ForeignMoneyFlowService.classify_foreign_flow(
        fii_change_pp=-0.75, consecutive_quarters=-1, latest_holding=14.00
    )
    assert cat4 == "FOREIGN_DISTRIBUTION"

    # 5. Strong distribution
    cat5, rat5 = ForeignMoneyFlowService.classify_foreign_flow(
        fii_change_pp=-1.10, consecutive_quarters=-2, latest_holding=12.00
    )
    assert cat5 == "STRONG_FOREIGN_DISTRIBUTION"


def test_promoter_pledge_risk_evaluation():
    """Verifies promoter pledge classification."""
    assert PromoterPledgeService.evaluate_pledge_status(0.0) == "NO_PLEDGE"
    assert PromoterPledgeService.evaluate_pledge_status(2.5) == "LOW_PLEDGE"
    assert PromoterPledgeService.evaluate_pledge_status(12.0) == "MODERATE_PLEDGE"
    assert PromoterPledgeService.evaluate_pledge_status(28.5) == "CRITICAL_PLEDGE_RISK"


def test_ownership_scoring_and_signals(db_session):
    """Verifies 0-100 Ownership Scoring Engine and signal generation."""
    patterns = [
        ShareholdingPattern(
            symbol="TESTSCORING",
            period="Q1FY25",
            filing_date=date(2024, 6, 30),
            promoter_holding=55.00,
            fii_holding=18.00,
            dii_holding=14.00,
            mutual_funds_holding=8.00,
            insurance_holding=5.00,
            banks_fi_holding=1.00,
            government_holding=0.00,
            public_holding=13.00,
            others_holding=0.00,
            promoter_pledged_pct=0.00,
            promoter_pledged_total_pct=0.00,
            total_foreign_investors_count=600,
            total_dii_count=300
        ),
        ShareholdingPattern(
            symbol="TESTSCORING",
            period="Q2FY25",
            filing_date=date(2024, 9, 30),
            promoter_holding=55.20,  # +0.20 pp
            fii_holding=18.80,       # +0.80 pp (Accumulation)
            dii_holding=14.50,       # +0.50 pp (Accumulation)
            mutual_funds_holding=8.40,
            insurance_holding=5.10,
            banks_fi_holding=1.00,
            government_holding=0.00,
            public_holding=11.50,
            others_holding=0.00,
            promoter_pledged_pct=0.00,
            promoter_pledged_total_pct=0.00,
            total_foreign_investors_count=640,
            total_dii_count=320
        )
    ]

    score = OwnershipScoringService.evaluate_ownership_score("TESTSCORING", patterns)

    assert score.ownership_score >= 70.0, f"Expected high score for institutional accumulation, got {score.ownership_score}"
    assert score.ownership_risk_score <= 30.0
    assert "FOREIGN_ACCUMULATION" in score.signals
    assert "PROMOTER_CONFIDENCE_IMPROVING" in score.signals
    assert "INSTITUTIONAL_CONVERGENCE" in score.signals
    assert score.foreign_flow_category == "FOREIGN_ACCUMULATION"


def test_quad_factor_institutional_alignment(db_session):
    """Verifies Quad-Factor Research synthesis across Technical, Fundamental, News, and Ownership."""
    orchestrator = OwnershipOrchestrator(db_session)
    orchestrator.analyze_stock("RELIANCE")

    quad_service = QuadFactorResearchService(db_session)
    result = quad_service.compute_quad_factor_for_stock("RELIANCE")

    assert result.symbol == "RELIANCE"
    assert result.quad_alignment in [
        "QUAD_FACTOR_BULLISH_CONVERGENCE",
        "INSTITUTIONAL_ACCUMULATION_IN_VALUE",
        "DISTRIBUTION_BULL_TRAP",
        "QUAD_FACTOR_BEARISH_BREAKDOWN",
        "CONTRARIAN_INSTITUTIONAL_ENTRY",
        "MIXED_EVIDENCE"
    ]
    assert result.conviction_score >= 0.0
    assert len(result.synthesis_rationale) > 20

