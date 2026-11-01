import pytest
from datetime import datetime, timezone, date
from app.core.database import SessionLocal, init_db
from app.news.models import (
    NewsSource, NewsArticle, NewsEvent, CompanyNewsMapping,
    GlobalEvent, NewsImpactAnalysis, TriFactorResearchResult
)
from app.news.services.deduplication_service import NewsDeduplicationService
from app.news.services.classification_service import NewsClassificationService
from app.news.services.entity_mapping_service import EntityRecognitionAndMappingService
from app.news.services.global_event_service import GlobalEventService
from app.news.services.tri_factor_research_service import TriFactorResearchService
from app.news.services.news_orchestrator import NewsOrchestrator


@pytest.fixture(scope="module")
def db_session():
    init_db()
    session = SessionLocal()
    yield session
    session.close()


def test_news_deduplication_and_jaccard_similarity(db_session):
    """Verifies that similar headlines from multiple publications cluster under the same NewsEvent."""
    import uuid
    uid = uuid.uuid4().hex[:6]
    h1 = f"Zydus Lifesciences acquires rare disease portfolio for 500 million euros {uid}"
    h2 = f"Zydus acquires rare disease portfolio for 500 million euros in Europe {uid}"
    h3 = f"Maruti Suzuki auto sales expand 15 percent across rural dealerships {uid}"

    sim_1_2 = NewsDeduplicationService.calculate_jaccard_similarity(h1, h2)
    sim_1_3 = NewsDeduplicationService.calculate_jaccard_similarity(h1, h3)

    assert sim_1_2 >= 0.40, f"Expected high similarity between related coverage, got {sim_1_2}"
    assert sim_1_3 < 0.20, f"Expected low similarity between different companies, got {sim_1_3}"

    # Cluster test
    now = datetime.now(timezone.utc)
    art1 = {"headline": h1, "published_at": now, "raw_category": "CORPORATE_ACTION"}
    event1, is_new1 = NewsDeduplicationService.find_or_create_event(db_session, art1)
    assert is_new1 is True

    art2 = {"headline": h2, "published_at": now, "raw_category": "CORPORATE_ACTION"}
    event2, is_new2 = NewsDeduplicationService.find_or_create_event(db_session, art2)
    assert is_new2 is False
    assert event1.id == event2.id
    assert event1.article_count >= 2


def test_news_classification_and_context_sentiment():
    """Verifies category classification and context-aware sentiment evaluation."""
    # Financial results
    cat = NewsClassificationService.classify_category("TCS reports Q3 net profit of Rs 12,000 crore")
    assert cat == "FINANCIAL_RESULTS"

    # Regulatory
    cat_reg = NewsClassificationService.classify_category("SEBI issues show cause notice to promoter group")
    assert cat_reg == "REGULATORY"

    # Commodity
    cat_comm = NewsClassificationService.classify_category("Brent crude oil surges above $85 amid Middle East tensions")
    assert cat_comm == "COMMODITY"

    # Contextual Sentiment (Never fool by shallow positive headlines when profit drops)
    sent_neg, score_neg = NewsClassificationService.analyze_sentiment(
        headline="ABC Ltd announces revenue of Rs 500 crore as net profit drops 60% due to margin compression"
    )
    assert sent_neg == "NEGATIVE"
    assert score_neg < 0.0

    # Genuine Positive
    sent_pos, score_pos = NewsClassificationService.analyze_sentiment(
        headline="L&T secures mega order worth Rs 15,000 crore for high-speed rail corridor"
    )
    assert sent_pos == "POSITIVE"
    assert score_pos > 0.0

    # Mixed
    sent_mix, score_mix = NewsClassificationService.analyze_sentiment(
        headline="Company profit zooms 25% but revenue declines on export slowdown"
    )
    assert sent_mix == "MIXED"
    assert score_mix == 0.0


def test_entity_recognition_and_multi_tier_transmission():
    """Verifies company recognition and multi-tier chain reaction economic mapping."""
    # 1. Direct Mention
    entities = EntityRecognitionAndMappingService.find_mentioned_entities(
        "HDFC Bank and Infosys lead benchmark Nifty rally"
    )
    symbols = [e["symbol"] for e in entities]
    assert "HDFCBANK" in symbols
    assert "INFY" in symbols

    # 2. Crude Oil Spike Chain Reaction
    crude_mappings = EntityRecognitionAndMappingService.map_macro_transmission(
        category="COMMODITY",
        headline="Brent crude spikes 7% as OPEC announces fresh output cuts",
        sentiment="NEGATIVE"
    )
    crude_symbols = {m["symbol"]: m for m in crude_mappings}
    
    # Upstream beneficiary
    assert "ONGC" in crude_symbols
    assert crude_symbols["ONGC"]["relationship_type"] == "BENEFICIARY"
    assert crude_symbols["ONGC"]["impact_direction"] == "POSITIVE"

    # Downstream victims
    assert "INDIGO" in crude_symbols
    assert crude_symbols["INDIGO"]["relationship_type"] == "AFFECTED"
    assert crude_symbols["INDIGO"]["impact_direction"] == "NEGATIVE"
    assert "ATF" in crude_symbols["INDIGO"]["reasoning"]

    assert "ASIANPAINT" in crude_symbols
    assert crude_symbols["ASIANPAINT"]["impact_direction"] == "NEGATIVE"

    # 3. Infrastructure Spending Transmission
    infra_mappings = EntityRecognitionAndMappingService.map_macro_transmission(
        category="ECONOMIC_POLICY",
        headline="Govt approves national infrastructure capex pipeline of Rs 10 lakh crore",
        sentiment="POSITIVE"
    )
    infra_symbols = {m["symbol"]: m for m in infra_mappings}
    assert "LT" in infra_symbols
    assert infra_symbols["LT"]["impact_direction"] == "POSITIVE"
    assert "ULTRACEMCO" in infra_symbols


def test_global_event_service_and_macro_mapping(db_session):
    """Verifies that global macro events conform to the 8-point structured explainability schema."""
    events = GlobalEventService.seed_or_update_global_events(db_session)
    assert len(events) >= 4

    crude_event = next(e for e in events if e.event_code == "CRUDE_OIL_OPEC_VOLATILITY")
    assert crude_event.what_happened is not None
    assert crude_event.why_it_matters is not None
    assert isinstance(crude_event.affected_sectors, list)
    assert isinstance(crude_event.affected_companies, list)
    assert crude_event.impact_direction in ["POSITIVE", "NEGATIVE", "MIXED", "UNCERTAIN"]
    assert crude_event.impact_horizon in ["IMMEDIATE", "SHORT_TERM", "LONG_TERM"]
    assert len(crude_event.evidence) > 10
    assert len(crude_event.uncertainties) > 10


def test_tri_factor_research_matrix(db_session):
    """Verifies synthesis across Technical, Fundamental, and News signals."""
    tf_service = TriFactorResearchService(db_session)

    # RELIANCE has solid fundamental data from earlier seed
    res = tf_service.compute_tri_factor_for_stock("RELIANCE", target_date=date.today())
    assert res.symbol == "RELIANCE"
    assert res.tri_factor_alignment in [
        "TRIPLE_BULLISH_ALIGNMENT", "TRIPLE_BEARISH_ALIGNMENT",
        "SPECULATIVE_MOMENTUM_DIVERGENCE", "VALUE_CONSOLIDATION",
        "CONTRARIAN_CATALYST", "MIXED_EVIDENCE"
    ]
    assert res.combined_conviction_score >= 0.0
    assert len(res.synthesis_rationale) > 20
