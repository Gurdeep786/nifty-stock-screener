from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean, ForeignKey, Index, JSON, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone, date
from app.core.database import Base


class FundamentalProfile(Base):
    __tablename__ = "fundamental_company_profiles"

    symbol = Column(String(30), ForeignKey("stocks.symbol"), primary_key=True, index=True)
    company_name = Column(String(255), nullable=False)
    sector = Column(String(100), nullable=True, index=True)
    industry = Column(String(100), nullable=True, index=True)
    market_cap_crore = Column(Numeric(14, 2), nullable=True)
    enterprise_value_crore = Column(Numeric(14, 2), nullable=True)
    current_price = Column(Numeric(10, 2), nullable=True)
    currency = Column(String(10), default="INR", nullable=False)
    website = Column(String(255), nullable=True)
    business_summary = Column(Text, nullable=True)
    employees = Column(Integer, nullable=True)
    data_source = Column(String(50), default="yfinance", nullable=False)
    last_reported_fiscal_year = Column(String(20), nullable=True)
    most_recent_quarter = Column(Date, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    metrics = relationship("FundamentalMetrics", back_populates="profile", cascade="all, delete-orphan")
    statements = relationship("FinancialStatement", back_populates="profile", cascade="all, delete-orphan")
    scores = relationship("FundamentalScore", back_populates="profile", cascade="all, delete-orphan")


class FinancialStatement(Base):
    __tablename__ = "fundamental_financial_statements"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("fundamental_company_profiles.symbol"), nullable=False, index=True)
    period = Column(String(30), nullable=False, index=True)  # e.g., "FY2024", "Q1FY25", "2024-03-31"
    statement_date = Column(Date, nullable=False, index=True)
    period_type = Column(String(20), nullable=False, index=True)  # "ANNUAL", "QUARTERLY"
    statement_type = Column(String(30), nullable=False, index=True)  # "INCOME_STATEMENT", "BALANCE_SHEET", "CASH_FLOW"
    report_type = Column(String(20), default="CONSOLIDATED", nullable=False)  # "CONSOLIDATED", "STANDALONE"
    raw_data = Column(JSON, nullable=False)  # Dictionary of all normalized financial line items
    source = Column(String(50), default="yfinance", nullable=False)
    retrieved_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    quality_status = Column(String(30), default="VERIFIED", nullable=False)

    profile = relationship("FundamentalProfile", back_populates="statements")

    __table_args__ = (
        Index("idx_fund_stmt_lookup", "symbol", "period", "statement_type", "report_type", unique=True),
    )


class FundamentalMetrics(Base):
    __tablename__ = "fundamental_metrics"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("fundamental_company_profiles.symbol"), nullable=False, index=True)
    period = Column(String(30), nullable=False, index=True)
    statement_date = Column(Date, nullable=False, index=True)
    period_type = Column(String(20), nullable=False)  # "ANNUAL", "QUARTERLY"
    report_type = Column(String(20), default="CONSOLIDATED", nullable=False)

    # 1. Financial Performance (in Crore INR where absolute)
    revenue_crore = Column(Numeric(14, 2), nullable=True)
    revenue_growth_yoy = Column(Numeric(8, 2), nullable=True)
    revenue_growth_qoq = Column(Numeric(8, 2), nullable=True)
    operating_profit_crore = Column(Numeric(14, 2), nullable=True)
    ebitda_crore = Column(Numeric(14, 2), nullable=True)
    ebitda_margin = Column(Numeric(8, 2), nullable=True)
    net_profit_crore = Column(Numeric(14, 2), nullable=True)
    net_profit_growth_yoy = Column(Numeric(8, 2), nullable=True)
    net_profit_growth_qoq = Column(Numeric(8, 2), nullable=True)
    eps = Column(Numeric(10, 2), nullable=True)
    eps_growth_yoy = Column(Numeric(8, 2), nullable=True)
    operating_margin = Column(Numeric(8, 2), nullable=True)
    net_profit_margin = Column(Numeric(8, 2), nullable=True)
    gross_margin = Column(Numeric(8, 2), nullable=True)

    # 2. Balance Sheet
    total_assets_crore = Column(Numeric(14, 2), nullable=True)
    total_liabilities_crore = Column(Numeric(14, 2), nullable=True)
    total_debt_crore = Column(Numeric(14, 2), nullable=True)
    short_term_debt_crore = Column(Numeric(14, 2), nullable=True)
    long_term_debt_crore = Column(Numeric(14, 2), nullable=True)
    debt_to_equity = Column(Numeric(8, 2), nullable=True)
    current_ratio = Column(Numeric(8, 2), nullable=True)
    quick_ratio = Column(Numeric(8, 2), nullable=True)
    reserves_crore = Column(Numeric(14, 2), nullable=True)
    net_worth_crore = Column(Numeric(14, 2), nullable=True)
    working_capital_crore = Column(Numeric(14, 2), nullable=True)

    # 3. Cash Flow
    operating_cash_flow_crore = Column(Numeric(14, 2), nullable=True)
    investing_cash_flow_crore = Column(Numeric(14, 2), nullable=True)
    financing_cash_flow_crore = Column(Numeric(14, 2), nullable=True)
    free_cash_flow_crore = Column(Numeric(14, 2), nullable=True)
    capex_crore = Column(Numeric(14, 2), nullable=True)
    cash_conversion_ratio = Column(Numeric(8, 2), nullable=True)  # CFO / Net Profit

    # 4. Profitability & Efficiency
    roe = Column(Numeric(8, 2), nullable=True)
    roce = Column(Numeric(8, 2), nullable=True)
    roa = Column(Numeric(8, 2), nullable=True)
    asset_turnover = Column(Numeric(8, 2), nullable=True)
    roic = Column(Numeric(8, 2), nullable=True)

    # 5. Valuation
    pe_ratio = Column(Numeric(10, 2), nullable=True)
    forward_pe = Column(Numeric(10, 2), nullable=True)
    pb_ratio = Column(Numeric(10, 2), nullable=True)
    ps_ratio = Column(Numeric(10, 2), nullable=True)
    ev_to_ebitda = Column(Numeric(10, 2), nullable=True)
    dividend_yield = Column(Numeric(8, 2), nullable=True)
    payout_ratio = Column(Numeric(8, 2), nullable=True)
    interest_coverage = Column(Numeric(8, 2), nullable=True)

    # 6. Sector Specific (e.g. Bank metrics)
    net_interest_margin = Column(Numeric(8, 2), nullable=True)
    credit_deposit_ratio = Column(Numeric(8, 2), nullable=True)

    # Classifications
    growth_trajectory = Column(String(30), default="INSUFFICIENT_DATA", nullable=False)
    data_source = Column(String(50), default="yfinance", nullable=False)
    calculated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    profile = relationship("FundamentalProfile", back_populates="metrics")

    __table_args__ = (
        Index("idx_fund_metrics_symbol_period", "symbol", "period", "period_type", unique=True),
    )


class FundamentalScore(Base):
    __tablename__ = "fundamental_scores"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("fundamental_company_profiles.symbol"), nullable=False, index=True)
    score_date = Column(Date, nullable=False, index=True)

    # Component Scores (0-100)
    growth_score = Column(Numeric(6, 2), nullable=True)
    profitability_score = Column(Numeric(6, 2), nullable=True)
    balance_sheet_score = Column(Numeric(6, 2), nullable=True)
    cash_flow_score = Column(Numeric(6, 2), nullable=True)
    efficiency_score = Column(Numeric(6, 2), nullable=True)
    valuation_score = Column(Numeric(6, 2), nullable=True)
    dividend_score = Column(Numeric(6, 2), nullable=True)

    # Composite Scores (0-100)
    fundamental_score = Column(Numeric(6, 2), nullable=False)
    fundamental_risk_score = Column(Numeric(6, 2), nullable=False)
    data_confidence_score = Column(Numeric(6, 2), nullable=False)

    # Category: STRONG, GOOD, NEUTRAL, WEAK, VERY_WEAK, INSUFFICIENT_DATA
    category = Column(String(30), nullable=False, index=True)
    strengths = Column(JSON, nullable=True)
    weaknesses = Column(JSON, nullable=True)
    red_flags = Column(JSON, nullable=True)
    active_weights = Column(JSON, nullable=True)
    detailed_explanation = Column(JSON, nullable=True)
    calculated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    profile = relationship("FundamentalProfile", back_populates="scores")

    __table_args__ = (
        Index("idx_fund_score_sym_date", "symbol", "score_date", unique=True),
    )


class CombinedResearchResult(Base):
    __tablename__ = "combined_research_results"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)

    technical_score = Column(Numeric(6, 2), nullable=True)
    fundamental_score = Column(Numeric(6, 2), nullable=True)
    combined_score = Column(Numeric(6, 2), nullable=False)

    technical_risk_score = Column(Numeric(6, 2), nullable=True)
    fundamental_risk_score = Column(Numeric(6, 2), nullable=True)
    combined_risk_score = Column(Numeric(6, 2), nullable=False)

    technical_confidence = Column(Numeric(6, 2), nullable=True)
    fundamental_confidence = Column(Numeric(6, 2), nullable=True)

    # Matrix Classification:
    # TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG
    # TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK
    # TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG
    # TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK
    # MIXED_SIGNAL
    # INSUFFICIENT_DATA
    matrix_category = Column(String(60), nullable=False, index=True)
    rank_position = Column(Integer, nullable=True)

    technical_rank_category = Column(String(50), nullable=True)
    fundamental_category = Column(String(30), nullable=True)
    summary_explanation = Column(Text, nullable=True)
    key_drivers = Column(JSON, nullable=True)
    cautions = Column(JSON, nullable=True)

    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("idx_comb_sym_date", "symbol", "trading_date", unique=True),
    )

