from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import date, datetime


class CompanyProfileSchema(BaseModel):
    symbol: str
    company_name: str
    sector: Optional[str] = None
    industry: Optional[str] = None
    market_cap_crore: Optional[float] = None
    enterprise_value_crore: Optional[float] = None
    current_price: Optional[float] = None
    currency: str = "INR"
    website: Optional[str] = None
    business_summary: Optional[str] = None
    employees: Optional[int] = None
    last_reported_fiscal_year: Optional[str] = None
    most_recent_quarter: Optional[date] = None
    data_source: str = "yfinance"


class FinancialStatementSchema(BaseModel):
    symbol: str
    period: str
    statement_date: date
    period_type: str  # "ANNUAL", "QUARTERLY"
    statement_type: str  # "INCOME_STATEMENT", "BALANCE_SHEET", "CASH_FLOW"
    report_type: str = "CONSOLIDATED"
    raw_data: Dict[str, Any]
    source: str = "yfinance"
    retrieved_at: Optional[datetime] = None


class FundamentalMetricsSchema(BaseModel):
    symbol: str
    period: str
    statement_date: date
    period_type: str
    report_type: str = "CONSOLIDATED"

    # Performance
    revenue_crore: Optional[float] = None
    revenue_growth_yoy: Optional[float] = None
    revenue_growth_qoq: Optional[float] = None
    operating_profit_crore: Optional[float] = None
    ebitda_crore: Optional[float] = None
    ebitda_margin: Optional[float] = None
    net_profit_crore: Optional[float] = None
    net_profit_growth_yoy: Optional[float] = None
    net_profit_growth_qoq: Optional[float] = None
    eps: Optional[float] = None
    eps_growth_yoy: Optional[float] = None
    operating_margin: Optional[float] = None
    net_profit_margin: Optional[float] = None
    gross_margin: Optional[float] = None

    # Balance Sheet
    total_assets_crore: Optional[float] = None
    total_liabilities_crore: Optional[float] = None
    total_debt_crore: Optional[float] = None
    short_term_debt_crore: Optional[float] = None
    long_term_debt_crore: Optional[float] = None
    debt_to_equity: Optional[float] = None
    current_ratio: Optional[float] = None
    quick_ratio: Optional[float] = None
    reserves_crore: Optional[float] = None
    net_worth_crore: Optional[float] = None
    working_capital_crore: Optional[float] = None

    # Cash Flow
    operating_cash_flow_crore: Optional[float] = None
    investing_cash_flow_crore: Optional[float] = None
    financing_cash_flow_crore: Optional[float] = None
    free_cash_flow_crore: Optional[float] = None
    capex_crore: Optional[float] = None
    cash_conversion_ratio: Optional[float] = None

    # Profitability & Efficiency
    roe: Optional[float] = None
    roce: Optional[float] = None
    roa: Optional[float] = None
    asset_turnover: Optional[float] = None
    roic: Optional[float] = None

    # Valuation & Market
    pe_ratio: Optional[float] = None
    forward_pe: Optional[float] = None
    pb_ratio: Optional[float] = None
    ps_ratio: Optional[float] = None
    ev_to_ebitda: Optional[float] = None
    dividend_yield: Optional[float] = None
    payout_ratio: Optional[float] = None
    interest_coverage: Optional[float] = None

    # Bank Metrics
    net_interest_margin: Optional[float] = None
    credit_deposit_ratio: Optional[float] = None

    growth_trajectory: str = "INSUFFICIENT_DATA"


class FundamentalScoreSchema(BaseModel):
    symbol: str
    score_date: date
    growth_score: Optional[float] = None
    profitability_score: Optional[float] = None
    balance_sheet_score: Optional[float] = None
    cash_flow_score: Optional[float] = None
    efficiency_score: Optional[float] = None
    valuation_score: Optional[float] = None
    dividend_score: Optional[float] = None

    fundamental_score: float
    fundamental_risk_score: float
    data_confidence_score: float

    category: str  # STRONG, GOOD, NEUTRAL, WEAK, VERY_WEAK, INSUFFICIENT_DATA
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    red_flags: List[Dict[str, Any]] = Field(default_factory=list)
    detailed_explanation: Optional[Dict[str, Any]] = None


class FundamentalStockDetailResponse(BaseModel):
    profile: CompanyProfileSchema
    latest_metrics: Optional[FundamentalMetricsSchema] = None
    score: Optional[FundamentalScoreSchema] = None
    annual_metrics: List[FundamentalMetricsSchema] = Field(default_factory=list)
    quarterly_metrics: List[FundamentalMetricsSchema] = Field(default_factory=list)
    red_flags: List[Dict[str, Any]] = Field(default_factory=list)


class PeerMetricComparisonSchema(BaseModel):
    symbol: str
    company_name: str
    market_cap_crore: Optional[float] = None
    pe_ratio: Optional[float] = None
    pb_ratio: Optional[float] = None
    ev_to_ebitda: Optional[float] = None
    roe: Optional[float] = None
    roce: Optional[float] = None
    net_profit_margin: Optional[float] = None
    revenue_growth_yoy: Optional[float] = None
    debt_to_equity: Optional[float] = None
    dividend_yield: Optional[float] = None
    fundamental_score: Optional[float] = None
    is_target_stock: bool = False
    is_sector_leader: bool = False


class PeerComparisonResponse(BaseModel):
    target_symbol: str
    sector: Optional[str] = None
    industry: Optional[str] = None
    peers_count: int
    leader_symbol: Optional[str] = None
    valuation_verdict: str  # "UNDERVALUED_RELATIVE_TO_PEERS", "PREMIUM_VALUATION", "IN_LINE", "UNAVAILABLE"
    peer_metrics: List[PeerMetricComparisonSchema] = Field(default_factory=list)


class CombinedResearchResultSchema(BaseModel):
    symbol: str
    trading_date: date
    technical_score: Optional[float] = None
    fundamental_score: Optional[float] = None
    combined_score: float

    technical_risk_score: Optional[float] = None
    fundamental_risk_score: Optional[float] = None
    combined_risk_score: float

    technical_confidence: Optional[float] = None
    fundamental_confidence: Optional[float] = None

    matrix_category: str
    rank_position: Optional[int] = None

    technical_rank_category: Optional[str] = None
    fundamental_category: Optional[str] = None
    summary_explanation: Optional[str] = None
    key_drivers: List[str] = Field(default_factory=list)
    cautions: List[str] = Field(default_factory=list)


class FundamentalStockSummarySchema(BaseModel):
    symbol: str
    company_name: str
    sector: Optional[str] = None
    industry: Optional[str] = None
    market_cap_crore: Optional[float] = None
    current_price: Optional[float] = None
    fundamental_score: Optional[float] = None
    fundamental_risk_score: Optional[float] = None
    data_confidence_score: Optional[float] = None
    category: Optional[str] = None
    pe_ratio: Optional[float] = None
    pb_ratio: Optional[float] = None
    roe: Optional[float] = None
    debt_to_equity: Optional[float] = None
    revenue_growth_yoy: Optional[float] = None
    net_profit_growth_yoy: Optional[float] = None
    free_cash_flow_crore: Optional[float] = None
    growth_trajectory: Optional[str] = None
    has_critical_red_flags: bool = False


class FundamentalDashboardResponse(BaseModel):
    total_analyzed: int
    strong_count: int
    good_count: int
    neutral_count: int
    weak_count: int
    high_debt_count: int
    cash_flow_concern_count: int
    top_fundamental_opportunities: List[FundamentalStockSummarySchema] = Field(default_factory=list)
    high_debt_risk_stocks: List[FundamentalStockSummarySchema] = Field(default_factory=list)
    cash_flow_concerns: List[FundamentalStockSummarySchema] = Field(default_factory=list)
    reasonable_valuation_stocks: List[FundamentalStockSummarySchema] = Field(default_factory=list)
    improving_performance_stocks: List[FundamentalStockSummarySchema] = Field(default_factory=list)


class FundamentalScreenerResponse(BaseModel):
    total: int
    page: int
    page_size: int
    stocks: List[FundamentalStockSummarySchema]


class CombinedResearchResponse(BaseModel):
    total: int
    matrix_distribution: Dict[str, int]
    candidates: List[CombinedResearchResultSchema]

