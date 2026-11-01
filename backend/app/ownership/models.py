from sqlalchemy import (
    Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean,
    ForeignKey, Index, JSON, Text, UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone, date
from app.core.database import Base


class ShareholdingPattern(Base):
    """Quarterly equity shareholding pattern filed with NSE and BSE under Regulation 31."""
    __tablename__ = "ownership_shareholding_patterns"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    period = Column(String(30), nullable=False, index=True)  # e.g., "Q1FY25", "Q2FY25", "2024-09-30"
    filing_date = Column(Date, nullable=False, index=True)
    
    # Ownership Breakdown Percentages (Sum = 100.0%)
    promoter_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    fii_holding = Column(Numeric(6, 2), default=0.0, nullable=False)  # Foreign Portfolio Investors (FII / FPI)
    dii_holding = Column(Numeric(6, 2), default=0.0, nullable=False)  # Domestic Institutional Investors
    mutual_funds_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    insurance_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    banks_fi_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    government_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    public_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    others_holding = Column(Numeric(6, 2), default=0.0, nullable=False)
    
    # Promoter Encumbrance & Pledge
    promoter_pledged_pct = Column(Numeric(6, 2), default=0.0, nullable=False)  # % of promoter stake that is pledged
    promoter_pledged_total_pct = Column(Numeric(6, 2), default=0.0, nullable=False)  # % of total company shares pledged
    
    # Investor Counts
    total_foreign_investors_count = Column(Integer, default=0, nullable=False)
    total_dii_count = Column(Integer, default=0, nullable=False)
    
    data_source = Column(String(50), default="NSE_BSE_FILINGS", nullable=False)
    retrieved_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("symbol", "period", name="uq_shareholding_sym_period"),
        Index("idx_shareholding_sym_filing", "symbol", "filing_date"),
    )


class DisclosedShareholder(Base):
    """Identifiable public institutional shareholders with stakes >= 1% or regulatory disclosures."""
    __tablename__ = "ownership_disclosed_shareholders"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    period = Column(String(30), nullable=False, index=True)
    shareholder_name = Column(String(255), nullable=False, index=True)
    category = Column(String(50), nullable=False, index=True)  # FII_FPI, MUTUAL_FUND, INSURANCE, PROMOTER, GOVERNMENT, OTHER
    
    holding_percentage = Column(Numeric(6, 2), nullable=False)
    shares_held = Column(BigInteger, nullable=True)
    change_pp = Column(Numeric(6, 2), nullable=True)  # Percentage point change QoQ
    entry_exit_status = Column(String(30), default="STABLE", nullable=False, index=True)  # NEW_ENTRY, STAKE_INCREASE, STAKE_DECREASE, EXIT, STABLE
    recorded_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_shareholder_lookup", "symbol", "period", "shareholder_name"),
    )


class OwnershipScore(Base):
    """Institutional accumulation, promoter pledge risk, and quantitative ownership score."""
    __tablename__ = "ownership_scores"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    score_date = Column(Date, nullable=False, index=True)
    
    ownership_score = Column(Numeric(6, 2), nullable=False)        # 0 to 100
    ownership_risk_score = Column(Numeric(6, 2), nullable=False)   # 0 to 100 (high = heavy pledge/dumping)
    
    # Classifications
    foreign_flow_category = Column(String(50), nullable=False, index=True)
    domestic_flow_category = Column(String(50), nullable=False, index=True)
    promoter_pledge_status = Column(String(40), default="NO_PLEDGE", nullable=False)
    
    # Metrics
    fii_consecutive_quarters = Column(Integer, default=0, nullable=False)
    dii_consecutive_quarters = Column(Integer, default=0, nullable=False)
    fii_change_pp_qoq = Column(Numeric(6, 2), default=0.0, nullable=False)
    dii_change_pp_qoq = Column(Numeric(6, 2), default=0.0, nullable=False)
    promoter_change_pp_qoq = Column(Numeric(6, 2), default=0.0, nullable=False)
    
    signals = Column(JSON, nullable=True)  # ["FOREIGN_ACCUMULATION", "INSTITUTIONAL_CONVERGENCE", etc.]
    rationale = Column(Text, nullable=False)
    confidence_score = Column(Numeric(6, 2), default=85.0, nullable=False)
    calculated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("symbol", "score_date", name="uq_ownership_score_sym_date"),
    )


class MarketInstitutionalCashFlow(Base):
    """Exchange-wide daily cash market gross and net institutional activity."""
    __tablename__ = "ownership_market_cash_flows"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    trade_date = Column(Date, unique=True, nullable=False, index=True)
    
    # FII / FPI Cash Market Activity (INR Crores)
    fii_gross_buy_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    fii_gross_sell_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    fii_net_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    
    # DII Cash Market Activity (INR Crores)
    dii_gross_buy_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    dii_gross_sell_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    dii_net_cr = Column(Numeric(12, 2), default=0.0, nullable=False)
    
    source = Column(String(50), default="NSE_EXCHANGE_REPORT", nullable=False)
    recorded_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class QuadFactorResearchResult(Base):
    """Institutional 4-Pillar Synthesis: Technical + Fundamental + News + Ownership."""
    __tablename__ = "quad_factor_research_results"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)
    
    # The 4 Factor Scores
    technical_score = Column(Numeric(6, 2), nullable=True)
    fundamental_score = Column(Numeric(6, 2), nullable=True)
    news_impact_score = Column(Numeric(6, 2), nullable=True)
    ownership_score = Column(Numeric(6, 2), nullable=True)
    
    # Synthesis
    quad_alignment = Column(String(60), nullable=False, index=True)
    conviction_score = Column(Numeric(6, 2), nullable=False)  # 0 to 100
    synthesis_rationale = Column(Text, nullable=False)
    key_risks = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_quad_factor_sym_date"),
        Index("idx_quad_sym_conviction", "symbol", "conviction_score"),
    )

