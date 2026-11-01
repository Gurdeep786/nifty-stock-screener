import pytest
from datetime import date, datetime, timezone
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.stock import Stock
from app.models.score import TechnicalScore
from app.models.indicator import TechnicalIndicator
from app.fundamental.models import FundamentalScore, FundamentalMetrics
from app.ownership.models import ShareholdingPattern, OwnershipScore
from app.combined.models import (
    CombinedScoringConfiguration,
    CombinedAnalysisRun,
    CombinedStockResult
)
from app.combined.services.sector_adapter import NullSectorAnalysisAdapter
from app.combined.services.correlation_service import CorrelationDampeningService
from app.combined.services.confidence_service import DataConfidenceService
from app.combined.services.risk_service import IndependentRiskService
from app.combined.services.scoring_service import CombinedScoringService
from app.combined.services.explanation_service import AIResearchExplanationService
from app.combined.services.orchestrator import CombinedOpportunityOrchestrator


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_sector_analysis_null_adapter():
    """Requirement 8 & 19: Sector Analysis is disabled, returns NOT_AVAILABLE cleanly with 0% weight."""
    adapter = NullSectorAnalysisAdapter()
    assert adapter.is_available() is False
    res = adapter.get_sector_evaluation("RELIANCE", sector="ENERGY")
    assert res["is_available"] is False
    assert res["status"] == "NOT_AVAILABLE"
    assert res["sector_score"] is None
    assert "Part 5" in res["note"]


def test_weights_validation_and_normalization():
    """Requirement 3: Validates that active weights sum to exactly 1.0."""
    from pydantic import ValidationError
    from app.combined.schemas import ScoringWeightsConfigSchema

    # Valid config summing to 1.0
    valid_cfg = ScoringWeightsConfigSchema(
        technical_weight=0.30,
        fundamental_weight=0.30,
        news_weight=0.20,
        ownership_weight=0.20,
        sector_weight=0.00
    )
    assert valid_cfg.technical_weight == 0.30

    # Invalid config summing to 0.90 must raise ValidationError
    with pytest.raises(ValidationError):
        ScoringWeightsConfigSchema(
            technical_weight=0.30,
            fundamental_weight=0.30,
            news_weight=0.20,
            ownership_weight=0.10,
            sector_weight=0.00
        )


def test_dynamic_weight_renormalisation_missing_module():
    """Requirement 3 & 6: Missing module does not use zero. Effective weights are renormalised and disclosed."""
    cfg = CombinedScoringConfiguration(
        technical_weight=0.300,
        fundamental_weight=0.300,
        news_weight=0.200,
        ownership_weight=0.200,
        sector_weight=0.000,
        min_valid_modules_required=2,
        min_confidence_threshold=30.0
    )

    # Technical (80.0) and Fundamental (70.0) are available; News and Ownership are MISSING
    tech_data = {"available": True, "technical_opportunity_score": 80.0}
    fund_data = {"available": True, "fundamental_score": 70.0}
    news_data = None
    own_data = None
    sector_data = {"is_available": False, "sector_score": None}

    risk_eval = {"risk_score": 25.0, "risk_category": "LOW", "major_risk_factors": []}
    confidence_eval = {"confidence_score": 60.0, "confidence_category": "MEDIUM"}

    res = CombinedScoringService.compute_combined_evaluation(
        symbol="TCS",
        company_name="Tata Consultancy Services",
        sector="IT",
        config=cfg,
        tech_data=tech_data,
        fund_data=fund_data,
        news_data=news_data,
        own_data=own_data,
        sector_data=sector_data,
        risk_evaluation=risk_eval,
        confidence_evaluation=confidence_eval
    )

    assert res["is_eligible"] is True
    # Valid sum was 0.30 + 0.30 = 0.60
    # Renormalised weights: 0.30/0.60 = 0.50 for tech, 0.50 for fund
    assert res["effective_weights"]["technical"] == 0.50
    assert res["effective_weights"]["fundamental"] == 0.50
    assert "news" not in res["effective_weights"]
    assert "ownership" not in res["effective_weights"]
    # Combined score = 0.50*80 + 0.50*70 = 75.0
    assert res["combined_score"] == 75.0
    assert "NEWS_INTELLIGENCE" in res["missing_modules"]
    assert "OWNERSHIP_FLOW" in res["missing_modules"]


def test_insufficient_evidence_safeguard():
    """Requirement 3 & 11: Fewer than 2 valid modules triggers INSUFFICIENT_EVIDENCE without fabricating scores."""
    cfg = CombinedScoringConfiguration(
        technical_weight=0.300,
        fundamental_weight=0.300,
        news_weight=0.200,
        ownership_weight=0.200,
        sector_weight=0.000,
        min_valid_modules_required=2,
        min_confidence_threshold=40.0
    )

    # Only Technical is available (1 module)
    tech_data = {"available": True, "technical_opportunity_score": 85.0}
    fund_data = None
    news_data = None
    own_data = None
    sector_data = {"is_available": False, "sector_score": None}

    risk_eval = {"risk_score": 30.0, "risk_category": "MODERATE", "major_risk_factors": []}
    confidence_eval = {"confidence_score": 25.0, "confidence_category": "INSUFFICIENT"}

    res = CombinedScoringService.compute_combined_evaluation(
        symbol="STARTUP",
        company_name="New Listing",
        sector="TECH",
        config=cfg,
        tech_data=tech_data,
        fund_data=fund_data,
        news_data=news_data,
        own_data=own_data,
        sector_data=sector_data,
        risk_evaluation=risk_eval,
        confidence_evaluation=confidence_eval
    )

    assert res["classification"] == "INSUFFICIENT_EVIDENCE"
    assert res["combined_score"] is None
    assert res["is_eligible"] is False
    assert "min required: 2" in res["ineligibility_reason"]


def test_correlation_and_double_counting_dampening():
    """Requirement 12: Detects collinear signals across modules and applies dampening penalty."""
    # Breakout + high momentum + revenue growth + net profit growth
    tech_data = {
        "is_breakout": True,
        "momentum_score": 85.0,
        "rsi_14": 74.0
    }
    fund_data = {
        "revenue_growth_yoy": 35.0,
        "net_profit_growth_yoy": 45.0
    }
    news_data = {
        "latest_headline": "Promoter buys stake via block deal",
        "sentiment": "POSITIVE"
    }
    own_data = {
        "fii_change_pp": 1.25,
        "dii_change_pp": 0.50
    }

    penalty, notes = CorrelationDampeningService.evaluate_collinear_signals(
        tech_data, fund_data, news_data, own_data
    )

    assert penalty > 0.0
    assert len(notes) >= 2
    assert any("Technical Collinearity" in n for n in notes)
    assert any("Fundamental Collinearity" in n for n in notes)
    assert any("Cross-Module Overlap" in n for n in notes)


def test_independent_risk_and_critical_pledge():
    """Requirement 10: Critical promoter pledge >= 20% immediately triggers high risk floor."""
    own_data_safe = {
        "available": True,
        "promoter_pledged_pct": 0.0,
        "promoter_pledged_total_pct": 0.0,
        "promoter_pledge_status": "NO_PLEDGE"
    }
    conf_data = {"confidence_category": "HIGH"}

    risk_safe = IndependentRiskService.evaluate_risk(
        symbol="TCS",
        sector="IT",
        tech_data={"available": True, "trend_direction": "BULLISH", "risk_score": 20.0},
        fund_data={"available": True, "fundamental_risk_score": 15.0},
        news_data={"available": True, "sentiment": "POSITIVE"},
        own_data=own_data_safe,
        confidence_data=conf_data
    )
    assert risk_safe["risk_category"] in ["LOW", "MODERATE"]

    # Now company with 25% promoter pledge
    own_data_pledged = {
        "available": True,
        "promoter_pledged_pct": 25.0,
        "promoter_pledged_total_pct": 12.0,
        "promoter_pledge_status": "CRITICAL_PLEDGE_RISK"
    }
    risk_pledged = IndependentRiskService.evaluate_risk(
        symbol="PLEDGECO",
        sector="MANUFACTURING",
        tech_data={"available": True, "trend_direction": "BULLISH", "risk_score": 20.0},
        fund_data={"available": True, "fundamental_risk_score": 15.0},
        news_data={"available": True, "sentiment": "POSITIVE"},
        own_data=own_data_pledged,
        confidence_data=conf_data
    )

    assert risk_pledged["risk_score"] >= 75.0
    assert risk_pledged["risk_category"] in ["HIGH", "VERY_HIGH"]
    assert any("CRITICAL PLEDGE ALERT" in factor for factor in risk_pledged["major_risk_factors"])


def test_e2e_combined_orchestration_and_reproducibility(db_session):
    """Requirement 14, 16, 18: Full orchestration run preserves snapshot and ranks opportunities."""
    # Seed stocks
    s1 = Stock(symbol="RELIANCE", company_name="Reliance Industries", is_active=True)
    s2 = Stock(symbol="TCS", company_name="Tata Consultancy Services", is_active=True)
    db_session.add_all([s1, s2])
    db_session.commit()

    # Seed Technical
    t1 = TechnicalScore(
        symbol="RELIANCE", trading_date=date(2026, 10, 30),
        trend_score=75.0, momentum_score=70.0, volume_score=65.0, liquidity_score=80.0,
        breakout_score=60.0, volatility_suitability_score=70.0, technical_opportunity_score=72.0,
        data_confidence_score=85.0, risk_score=25.0
    )
    t2 = TechnicalScore(
        symbol="TCS", trading_date=date(2026, 10, 30),
        trend_score=85.0, momentum_score=80.0, volume_score=75.0, liquidity_score=90.0,
        breakout_score=75.0, volatility_suitability_score=80.0, technical_opportunity_score=82.0,
        data_confidence_score=90.0, risk_score=20.0
    )
    db_session.add_all([t1, t2])

    # Seed Fundamental
    f1 = FundamentalScore(
        symbol="RELIANCE", score_date=date(2026, 10, 30),
        fundamental_score=70.0, fundamental_risk_score=25.0, data_confidence_score=80.0,
        category="GOOD"
    )
    f2 = FundamentalScore(
        symbol="TCS", score_date=date(2026, 10, 30),
        fundamental_score=85.0, fundamental_risk_score=15.0, data_confidence_score=90.0,
        category="STRONG"
    )
    db_session.add_all([f1, f2])

    # Seed Ownership
    o1 = OwnershipScore(
        symbol="RELIANCE", score_date=date(2026, 10, 30),
        ownership_score=60.0, ownership_risk_score=20.0,
        foreign_flow_category="STABLE", domestic_flow_category="ACCUMULATION",
        promoter_pledge_status="NO_PLEDGE", rationale="Stable ownership"
    )
    o2 = OwnershipScore(
        symbol="TCS", score_date=date(2026, 10, 30),
        ownership_score=75.0, ownership_risk_score=15.0,
        foreign_flow_category="FOREIGN_ACCUMULATION", domestic_flow_category="ACCUMULATION",
        promoter_pledge_status="NO_PLEDGE", rationale="Institutional accumulation"
    )
    db_session.add_all([o1, o2])
    db_session.commit()

    orchestrator = CombinedOpportunityOrchestrator(db_session)
    run_record = orchestrator.run_combined_analysis(as_of_date=date(2026, 10, 30))

    assert run_record.status == "COMPLETED"
    assert run_record.total_stocks == 2
    assert run_record.eligible_stocks == 2
    assert run_record.bullish_count >= 1

    # Verify results stored
    results = db_session.query(CombinedStockResult).filter(
        CombinedStockResult.run_id == run_record.id
    ).order_by(CombinedStockResult.opportunity_rank.asc()).all()

    assert len(results) == 2
    top_pick = results[0]
    assert top_pick.symbol == "TCS"
    assert top_pick.opportunity_rank == 1
    assert top_pick.combined_score > results[1].combined_score
    assert top_pick.classification == "BULLISH"
    assert "invalidation_conditions" in top_pick.__dict__ or top_pick.invalidation_conditions is not None
    assert top_pick.evidence_hash is not None
    assert top_pick.sector_status == "NOT_AVAILABLE"


def test_bearish_classification_and_weak_structure():
    """Requirement 8 & 9: Bearish opportunity classification on negative signals and high risk."""
    cfg = CombinedScoringConfiguration(
        technical_weight=0.300,
        fundamental_weight=0.300,
        news_weight=0.200,
        ownership_weight=0.200,
        sector_weight=0.000,
        bullish_threshold=65.0,
        bearish_threshold=40.0
    )

    tech_data = {
        "available": True,
        "technical_opportunity_score": 25.0,
        "trend_direction": "STRONG_BEARISH",
        "risk_score": 80.0
    }
    fund_data = {
        "available": True,
        "fundamental_score": 30.0,
        "net_profit_growth_yoy": -28.0,
        "fundamental_risk_score": 75.0
    }
    news_data = {
        "available": True,
        "news_impact_score": 30.0,
        "sentiment": "NEGATIVE",
        "latest_headline": "Regulatory audit flags financial reporting discrepancies"
    }
    own_data = {
        "available": True,
        "ownership_score": 30.0,
        "fii_change_pp": -1.80,
        "foreign_flow_category": "FOREIGN_DISTRIBUTION"
    }

    risk_eval = {"risk_score": 82.0, "risk_category": "VERY_HIGH", "major_risk_factors": ["High leverage", "Negative profit"]}
    conf_eval = {"confidence_score": 85.0, "confidence_category": "HIGH"}

    res = CombinedScoringService.compute_combined_evaluation(
        symbol="WEAKCO",
        company_name="Vulnerable Enterprises",
        sector="METALS",
        config=cfg,
        tech_data=tech_data,
        fund_data=fund_data,
        news_data=news_data,
        own_data=own_data,
        sector_data={"is_available": False},
        risk_evaluation=risk_eval,
        confidence_evaluation=conf_eval
    )

    assert res["classification"] == "BEARISH"
    assert "BEARISH_OPPORTUNITY" in res["matched_categories"]
    assert res["combined_score"] <= 40.0
    assert len(res["negative_evidence"]) >= 2


def test_historical_as_of_date_zero_lookahead(db_session):
    """Requirement 13: As-of date query strictly filters out future data, preventing lookahead bias."""
    stock = Stock(symbol="INFY", company_name="Infosys Ltd", is_active=True)
    db_session.add(stock)

    # Q1 score (June 2026)
    t_past = TechnicalScore(
        symbol="INFY", trading_date=date(2026, 6, 30),
        trend_score=60.0, momentum_score=60.0, volume_score=60.0, liquidity_score=70.0,
        breakout_score=50.0, volatility_suitability_score=60.0, technical_opportunity_score=60.0,
        data_confidence_score=70.0, risk_score=30.0
    )
    # Q2 future score (October 2026)
    t_future = TechnicalScore(
        symbol="INFY", trading_date=date(2026, 10, 30),
        trend_score=90.0, momentum_score=90.0, volume_score=90.0, liquidity_score=90.0,
        breakout_score=90.0, volatility_suitability_score=90.0, technical_opportunity_score=90.0,
        data_confidence_score=90.0, risk_score=10.0
    )
    db_session.add_all([t_past, t_future])
    db_session.commit()

    orchestrator = CombinedOpportunityOrchestrator(db_session)
    tech_data, _, _, _, _ = orchestrator.extract_stock_module_data("INFY", as_of_date=date(2026, 7, 1))

    # Must extract the past record (60.0), NOT the future October record (90.0)
    assert tech_data["trading_date"] == date(2026, 6, 30)
    assert tech_data["technical_opportunity_score"] == 60.0


def test_industry_appropriate_banking_leverage():
    """Requirement 5 & 10: Financial institutions/banks are not penalized for normal high debt-to-equity."""
    conf_data = {"confidence_category": "HIGH"}

    # Manufacturing company with D/E = 3.0 (elevated risk)
    mfg_risk = IndependentRiskService.evaluate_risk(
        symbol="STEELCO",
        sector="STEEL & METALS",
        tech_data={"available": True, "risk_score": 25.0},
        fund_data={"available": True, "debt_to_equity": 3.0, "fundamental_risk_score": 30.0},
        news_data={"available": True, "sentiment": "NEUTRAL"},
        own_data={"available": True, "promoter_pledged_pct": 0.0},
        confidence_data=conf_data
    )

    # Bank with D/E = 6.0 (normal leverage for credit institutions)
    bank_risk = IndependentRiskService.evaluate_risk(
        symbol="BIGBANK",
        sector="FINANCIAL SERVICES / BANKS",
        tech_data={"available": True, "risk_score": 25.0},
        fund_data={"available": True, "debt_to_equity": 6.0, "fundamental_risk_score": 30.0},
        news_data={"available": True, "sentiment": "NEUTRAL"},
        own_data={"available": True, "promoter_pledged_pct": 0.0},
        confidence_data=conf_data
    )

    # Manufacturing company must flag debt leverage, whereas Bank must not flag D/E as dangerous
    assert any("Elevated Leverage" in f for f in mfg_risk["major_risk_factors"])
    assert not any("Elevated Leverage" in f for f in bank_risk["major_risk_factors"])


def test_run_comparison_score_shift(db_session):
    """Requirement 14 & 16: Compares current run vs previous run and reports metric drifts."""
    r1 = CombinedAnalysisRun(
        run_uuid="run_001", run_date=date(2026, 9, 30),
        status="COMPLETED", total_stocks=1, eligible_stocks=1
    )
    r2 = CombinedAnalysisRun(
        run_uuid="run_002", run_date=date(2026, 10, 30),
        status="COMPLETED", total_stocks=1, eligible_stocks=1
    )
    db_session.add_all([r1, r2])
    db_session.commit()

    s_past = CombinedStockResult(
        run_id=r1.id, symbol="RELIANCE", analysis_date=date(2026, 9, 30), as_of_date=date(2026, 9, 30),
        combined_score=68.0, classification="NEUTRAL", matrix_category="BALANCED_EVIDENCE",
        risk_score=35.0, confidence_score=75.0, is_eligible=True,
        active_weights={}, effective_weights={}, module_availability={}, matched_categories=[],
        risk_category="MODERATE", confidence_category="MEDIUM", completeness_pct=80.0,
        ai_summary="Past neutral"
    )
    s_curr = CombinedStockResult(
        run_id=r2.id, symbol="RELIANCE", analysis_date=date(2026, 10, 30), as_of_date=date(2026, 10, 30),
        combined_score=78.5, classification="BULLISH", matrix_category="QUAD_FACTOR_BULLISH_CONVERGENCE",
        risk_score=22.0, confidence_score=85.0, is_eligible=True,
        active_weights={}, effective_weights={}, module_availability={}, matched_categories=[],
        risk_category="LOW", confidence_category="HIGH", completeness_pct=90.0,
        ai_summary="Current bullish"
    )
    db_session.add_all([s_past, s_curr])
    db_session.commit()

    orchestrator = CombinedOpportunityOrchestrator(db_session)
    comp = orchestrator.compare_stock_runs("RELIANCE", current_run_id=r2.id, previous_run_id=r1.id)

    assert comp["combined_score_diff"] == 10.5
    assert comp["risk_score_diff"] == -13.0
    assert comp["classification_changed"] is True
    assert comp["previous_classification"] == "NEUTRAL"
    assert comp["current_classification"] == "BULLISH"
