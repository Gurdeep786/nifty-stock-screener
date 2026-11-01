from sqlalchemy import (
    Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean,
    ForeignKey, Index, JSON, Text
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone, date
from app.core.database import Base


class NewsSource(Base):
    __tablename__ = "news_sources"

    source_id = Column(String(50), primary_key=True)
    name = Column(String(100), nullable=False)
    source_type = Column(String(30), nullable=False)  # REGULATORY, FINANCIAL_MEDIA, OFFICIAL_DISCLOSURE, GLOBAL_MACRO
    base_url = Column(String(255), nullable=True)
    reliability_score = Column(Numeric(5, 2), default=80.0, nullable=False)  # 0 to 100
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    articles = relationship("NewsArticle", back_populates="source_rel")


class NewsEvent(Base):
    """Clustered unique news event linking multiple duplicate or ongoing articles."""
    __tablename__ = "news_events"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    event_uuid = Column(String(64), unique=True, index=True, nullable=False)
    title = Column(String(500), nullable=False)
    event_category = Column(String(50), nullable=False, index=True)
    first_published_at = Column(DateTime(timezone=True), nullable=False, index=True)
    last_updated_at = Column(DateTime(timezone=True), nullable=False)
    article_count = Column(Integer, default=1, nullable=False)
    primary_sector = Column(String(100), nullable=True, index=True)
    primary_symbol = Column(String(30), nullable=True, index=True)
    is_breaking = Column(Boolean, default=False, nullable=False)
    significance_score = Column(Numeric(5, 2), default=50.0, nullable=False)
    ai_summary = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    articles = relationship("NewsArticle", back_populates="event_rel")
    company_mappings = relationship("CompanyNewsMapping", back_populates="event_rel")


class NewsArticle(Base):
    """Ingested news article with full provenance, timestamps, and classifications."""
    __tablename__ = "news_articles"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    event_id = Column(BigInteger().with_variant(Integer, "sqlite"), ForeignKey("news_events.id"), nullable=True, index=True)
    source_id = Column(String(50), ForeignKey("news_sources.source_id"), nullable=False, index=True)
    headline = Column(String(500), nullable=False, index=True)
    summary = Column(Text, nullable=True)
    content = Column(Text, nullable=True)
    source_url = Column(String(1000), unique=True, nullable=False)
    author = Column(String(255), nullable=True)
    published_at = Column(DateTime(timezone=True), nullable=False, index=True)
    retrieved_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    event_date = Column(Date, nullable=False, index=True)
    
    # Classifications
    category = Column(String(50), nullable=False, index=True)
    sentiment = Column(String(20), default="NEUTRAL", nullable=False, index=True)  # POSITIVE, NEGATIVE, NEUTRAL, MIXED, UNCERTAIN
    sentiment_score = Column(Numeric(5, 2), default=0.0, nullable=False)  # -1.00 to 1.00
    importance_score = Column(Numeric(5, 2), default=50.0, nullable=False)  # 0 to 100
    freshness_status = Column(String(30), default="BREAKING", nullable=False, index=True)  # BREAKING, DEVELOPING, COMPLETED, ARCHIVED
    article_hash = Column(String(64), index=True, nullable=False)

    source_rel = relationship("NewsSource", back_populates="articles")
    event_rel = relationship("NewsEvent", back_populates="articles")
    company_mappings = relationship("CompanyNewsMapping", back_populates="article_rel", cascade="all, delete-orphan")
    sector_mappings = relationship("SectorNewsMapping", back_populates="article_rel", cascade="all, delete-orphan")
    impact_analysis = relationship("NewsImpactAnalysis", back_populates="article_rel", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_news_article_date_category", "event_date", "category"),
    )


class CompanyNewsMapping(Base):
    """Maps an article/event to specific NSE/BSE stocks with transmission reasoning and impact."""
    __tablename__ = "company_news_mappings"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    article_id = Column(BigInteger().with_variant(Integer, "sqlite"), ForeignKey("news_articles.id"), nullable=False, index=True)
    event_id = Column(BigInteger().with_variant(Integer, "sqlite"), ForeignKey("news_events.id"), nullable=True, index=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    company_name = Column(String(255), nullable=True)
    
    relationship_type = Column(String(50), nullable=False, index=True)  # PRIMARY_SUBJECT, SUPPLIER, CUSTOMER, COMPETITOR, BENEFICIARY, AFFECTED
    impact_direction = Column(String(20), nullable=False, index=True)   # VERY_POSITIVE, POSITIVE, NEUTRAL, NEGATIVE, VERY_NEGATIVE, UNCERTAIN
    impact_magnitude = Column(Numeric(5, 2), default=50.0, nullable=False)  # 0 to 100
    confidence = Column(Numeric(5, 2), default=75.0, nullable=False)        # 0 to 100
    reasoning = Column(Text, nullable=False)
    transmission_channel = Column(String(255), nullable=True)  # e.g., "Input Cost Inflation", "Demand Spillover", "Export Tariffs"
    expected_duration = Column(String(20), default="SHORT_TERM", nullable=False)  # IMMEDIATE, SHORT_TERM, LONG_TERM
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    article_rel = relationship("NewsArticle", back_populates="company_mappings")
    event_rel = relationship("NewsEvent", back_populates="company_mappings")

    __table_args__ = (
        Index("idx_comp_news_sym_dir", "symbol", "impact_direction"),
    )


class SectorNewsMapping(Base):
    """Maps an article to broader market sector impacts."""
    __tablename__ = "sector_news_mappings"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    article_id = Column(BigInteger().with_variant(Integer, "sqlite"), ForeignKey("news_articles.id"), nullable=False, index=True)
    sector = Column(String(100), nullable=False, index=True)
    impact_direction = Column(String(20), nullable=False)
    impact_magnitude = Column(Numeric(5, 2), default=50.0, nullable=False)
    reasoning = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    article_rel = relationship("NewsArticle", back_populates="sector_mappings")


class GlobalEvent(Base):
    """Macroeconomic, global monetary, commodity or geopolitical events affecting Indian equities."""
    __tablename__ = "global_events"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    event_code = Column(String(60), unique=True, index=True, nullable=False)
    title = Column(String(255), nullable=False)
    category = Column(String(50), nullable=False, index=True)  # US_ECONOMY, CHINA, CRUDE_OIL, GEOPOLITICS, INDIAN_ECONOMY
    event_date = Column(Date, nullable=False, index=True)
    
    what_happened = Column(Text, nullable=False)
    why_it_matters = Column(Text, nullable=False)
    affected_sectors = Column(JSON, nullable=False)      # [{"sector": "Oil & Gas", "impact": "POSITIVE", "reason": "..."}]
    affected_companies = Column(JSON, nullable=False)    # [{"symbol": "ONGC", "impact": "POSITIVE", "reason": "..."}]
    impact_direction = Column(String(20), nullable=False) # POSITIVE, NEGATIVE, MIXED, UNCERTAIN
    impact_horizon = Column(String(20), default="SHORT_TERM", nullable=False)  # IMMEDIATE, SHORT_TERM, LONG_TERM
    evidence = Column(Text, nullable=False)
    uncertainties = Column(Text, nullable=False)
    source_references = Column(JSON, nullable=True)      # [{"source": "Federal Reserve", "url": "..."}]
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class NewsImpactAnalysis(Base):
    """Detailed multi-dimensional impact score and explainability."""
    __tablename__ = "news_impact_analyses"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    article_id = Column(BigInteger().with_variant(Integer, "sqlite"), ForeignKey("news_articles.id"), unique=True, nullable=False)
    
    company_impact_score = Column(Numeric(5, 2), default=50.0, nullable=False)
    sector_impact_score = Column(Numeric(5, 2), default=50.0, nullable=False)
    market_impact_score = Column(Numeric(5, 2), default=50.0, nullable=False)
    overall_impact_direction = Column(String(20), nullable=False)
    confidence_score = Column(Numeric(5, 2), default=75.0, nullable=False)
    
    business_impact_explanation = Column(Text, nullable=False)
    market_reaction_explanation = Column(Text, nullable=False)
    risks_and_uncertainties = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    article_rel = relationship("NewsArticle", back_populates="impact_analysis")


class TriFactorResearchResult(Base):
    """Consolidated Technical + Fundamental + News research synthesis."""
    __tablename__ = "tri_factor_research_results"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)
    
    # Technical Dimension
    technical_score = Column(Numeric(5, 2), nullable=True)
    technical_trend = Column(String(50), nullable=True)
    
    # Fundamental Dimension
    fundamental_score = Column(Numeric(5, 2), nullable=True)
    fundamental_category = Column(String(50), nullable=True)
    
    # News & Catalyst Dimension
    news_impact_score = Column(Numeric(5, 2), nullable=True)
    news_sentiment = Column(String(20), nullable=True)
    active_news_count = Column(Integer, default=0, nullable=False)
    
    # Synthesis & Conviction
    tri_factor_alignment = Column(String(60), nullable=False, index=True)
    combined_conviction_score = Column(Numeric(5, 2), nullable=False)
    synthesis_rationale = Column(Text, nullable=False)
    key_risks = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_tri_factor_sym_date", "symbol", "trading_date", unique=True),
    )


class NewsIngestionLog(Base):
    """Execution log for news crawling and RSS ingestion."""
    __tablename__ = "news_ingestion_logs"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    source_id = Column(String(50), nullable=False)
    articles_fetched = Column(Integer, default=0, nullable=False)
    articles_inserted = Column(Integer, default=0, nullable=False)
    duplicates_skipped = Column(Integer, default=0, nullable=False)
    errors_count = Column(Integer, default=0, nullable=False)
    status = Column(String(20), default="SUCCESS", nullable=False)
    error_message = Column(Text, nullable=True)
    executed_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

