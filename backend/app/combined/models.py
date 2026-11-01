from sqlalchemy import (
    Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean,
    ForeignKey, Index, JSON, Text, UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone, date
from app.core.database import Base


class CombinedScoringConfiguration(Base):
    """Configurable weights, risk thresholds, and filter rules for the Combined Engine."""
    __tablename__ = "combined_scoring_configurations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    config_name = Column(String(50), unique=True, nullable=False, default="DEFAULT")
    version = Column(Integer, default=1, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Initial weights: Technical 30%, Fundamental 30%, News 20%, Ownership 20%, Sector 0%
    technical_weight = Column(Numeric(4, 3), default=0.300, nullable=False)
    fundamental_weight = Column(Numeric(4, 3), default=0.300, nullable=False)
    news_weight = Column(Numeric(4, 3), default=0.200, nullable=False)
    ownership_weight = Column(Numeric(4, 3), default=0.200, nullable=False)
    sector_weight = Column(Numeric(4, 3), default=0.000, nullable=False)  # Disabled until Part 5

    # Thresholds
    min_confidence_threshold = Column(Numeric(5, 2), default=40.0, nullable=False)
    min_valid_modules_required = Column(Integer, default=2, nullable=False)
    bullish_threshold = Column(Numeric(5, 2), default=65.0, nullable=False)
    bearish_threshold = Column(Numeric(5, 2), default=40.0, nullable=False)

    # Risk tiers
    risk_threshold_low = Column(Numeric(5, 2), default=25.0, nullable=False)
    risk_threshold_moderate = Column(Numeric(5, 2), default=50.0, nullable=False)
    risk_threshold_high = Column(Numeric(5, 2), default=75.0, nullable=False)

    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class CombinedAnalysisRun(Base):
    """Historical snapshot record for each batch run of the Combined Engine."""
    __tablename__ = "combined_analysis_runs"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    run_uuid = Column(String(64), unique=True, index=True, nullable=False)
    run_date = Column(Date, nullable=False, index=True)
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(20), default="RUNNING", nullable=False, index=True)  # RUNNING, COMPLETED, FAILED

    total_stocks = Column(Integer, default=0, nullable=False)
    eligible_stocks = Column(Integer, default=0, nullable=False)
    bullish_count = Column(Integer, default=0, nullable=False)
    bearish_count = Column(Integer, default=0, nullable=False)
    high_risk_count = Column(Integer, default=0, nullable=False)
    insufficient_data_count = Column(Integer, default=0, nullable=False)

    engine_version = Column(String(20), default="1.0.0", nullable=False)
    config_version = Column(Integer, default=1, nullable=False)
    parameters = Column(JSON, nullable=True)
    error_message = Column(Text, nullable=True)

    results = relationship("CombinedStockResult", back_populates="run", cascade="all, delete-orphan")


class CombinedStockResult(Base):
    """Comprehensive stock-level evaluation combining Technical, Fundamental, News, and Ownership."""
    __tablename__ = "combined_stock_results"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    run_id = Column(BigInteger, ForeignKey("combined_analysis_runs.id"), nullable=False, index=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    company_name = Column(String(255), nullable=True)
    sector = Column(String(100), nullable=True, index=True)
    industry = Column(String(100), nullable=True)
    analysis_date = Column(Date, nullable=False, index=True)
    as_of_date = Column(Date, nullable=False, index=True)

    # Combined Opportunity Score & Classification
    combined_score = Column(Numeric(6, 2), nullable=True)  # None if insufficient evidence
    opportunity_rank = Column(Integer, nullable=True, index=True)
    classification = Column(String(50), nullable=False, index=True)  # BULLISH, BEARISH, NEUTRAL, INSUFFICIENT_EVIDENCE
    matrix_category = Column(String(60), nullable=False, index=True)
    is_eligible = Column(Boolean, default=True, nullable=False, index=True)
    ineligibility_reason = Column(String(255), nullable=True)

    # Individual Module Scores (Kept clearly visible alongside combined score)
    technical_score = Column(Numeric(6, 2), nullable=True)
    fundamental_score = Column(Numeric(6, 2), nullable=True)
    news_score = Column(Numeric(6, 2), nullable=True)
    ownership_score = Column(Numeric(6, 2), nullable=True)
    sector_score = Column(Numeric(6, 2), nullable=True)  # Always None/Not Available for Part 6
    sector_status = Column(String(30), default="NOT_AVAILABLE", nullable=False)

    # Weights Transparency & Renormalisation
    active_weights = Column(JSON, nullable=False)      # Configured dimension weights
    effective_weights = Column(JSON, nullable=False)   # Dynamically renormalised weights
    missing_modules = Column(JSON, nullable=True)      # e.g., ["SECTOR_ANALYSIS", "NEWS"]

    # Correlation Dampening
    correlation_penalty = Column(Numeric(5, 2), default=0.0, nullable=False)
    correlation_notes = Column(JSON, nullable=True)

    # Independent Multi-Dimensional Risk Assessment (Separated from opportunity)
    risk_score = Column(Numeric(6, 2), nullable=False)
    risk_category = Column(String(20), nullable=False, index=True)  # LOW, MODERATE, HIGH, VERY_HIGH
    risk_breakdown = Column(JSON, nullable=True)  # {financial_risk, leverage_risk, liquidity_risk, volatility_risk, technical_risk, pledge_risk, news_risk}
    major_risk_factors = Column(JSON, nullable=True)

    # Data Completeness & Confidence (Mandatory)
    confidence_score = Column(Numeric(6, 2), nullable=False)
    confidence_category = Column(String(20), nullable=False, index=True)  # HIGH, MEDIUM, LOW, INSUFFICIENT
    completeness_pct = Column(Numeric(5, 2), nullable=False)
    freshness_days = Column(Integer, default=0, nullable=False)
    module_availability = Column(JSON, nullable=False)  # {tech: bool, fund: bool, news: bool, own: bool, sec: bool}
    missing_critical_fields = Column(JSON, nullable=True)

    # Intelligent Multi-Category Membership (A stock can match multiple categories)
    matched_categories = Column(JSON, nullable=False)  # ["BULLISH_OPPORTUNITY", "TECHNICAL_BREAKOUT", "INSTITUTIONAL_ACCUMULATION"]

    # Evidence Lists & Catalysts
    positive_evidence = Column(JSON, nullable=True)
    negative_evidence = Column(JSON, nullable=True)
    key_catalysts = Column(JSON, nullable=True)
    warning_signals = Column(JSON, nullable=True)

    # Grounded AI Explanation & Invalidation Conditions
    ai_summary = Column(Text, nullable=False)
    ai_strengths = Column(JSON, nullable=True)
    ai_weaknesses = Column(JSON, nullable=True)
    invalidation_conditions = Column(JSON, nullable=True)
    evidence_hash = Column(String(64), nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    run = relationship("CombinedAnalysisRun", back_populates="results")

    __table_args__ = (
        UniqueConstraint("run_id", "symbol", name="uq_comb_stock_run_sym"),
        Index("idx_comb_stock_date_sym", "analysis_date", "symbol"),
        Index("idx_comb_stock_class_rank", "classification", "opportunity_rank"),
    )

