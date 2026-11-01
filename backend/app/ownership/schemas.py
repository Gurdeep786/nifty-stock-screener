from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime, date


class ShareholdingPatternSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    symbol: str
    period: str
    filing_date: date
    promoter_holding: float
    fii_holding: float
    dii_holding: float
    mutual_funds_holding: float
    insurance_holding: float
    banks_fi_holding: float
    government_holding: float
    public_holding: float
    others_holding: float
    promoter_pledged_pct: float
    promoter_pledged_total_pct: float
    total_foreign_investors_count: int
    total_dii_count: int
    data_source: str


class DisclosedShareholderSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    symbol: str
    period: str
    shareholder_name: str
    category: str
    holding_percentage: float
    shares_held: Optional[int] = None
    change_pp: Optional[float] = None
    entry_exit_status: str


class OwnershipScoreSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    symbol: str
    score_date: date
    ownership_score: float
    ownership_risk_score: float
    foreign_flow_category: str
    domestic_flow_category: str
    promoter_pledge_status: str
    fii_consecutive_quarters: int
    dii_consecutive_quarters: int
    fii_change_pp_qoq: float
    dii_change_pp_qoq: float
    promoter_change_pp_qoq: float
    signals: Optional[List[str]] = None
    rationale: str
    confidence_score: float


class MarketCashFlowSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    trade_date: date
    fii_gross_buy_cr: float
    fii_gross_sell_cr: float
    fii_net_cr: float
    dii_gross_buy_cr: float
    dii_gross_sell_cr: float
    dii_net_cr: float
    source: str


class StockOwnershipDossierSchema(BaseModel):
    symbol: str
    company_name: Optional[str] = None
    latest_pattern: Optional[ShareholdingPatternSchema] = None
    previous_pattern: Optional[ShareholdingPatternSchema] = None
    historical_patterns: List[ShareholdingPatternSchema] = []
    changes_pp: Dict[str, float] = {}  # fii_change_pp, dii_change_pp, promoter_change_pp, pledge_change_pp
    score: Optional[OwnershipScoreSchema] = None
    top_shareholders: List[DisclosedShareholderSchema] = []
    signals: List[str] = []


class ForeignMoneyFlowItemSchema(BaseModel):
    symbol: str
    company_name: str
    sector: str
    previous_fii_holding: float
    latest_fii_holding: float
    change_pp: float
    consecutive_quarters: int
    reporting_period: str
    new_foreign_investors: List[str] = []


class ForeignMoneyFlowResponseSchema(BaseModel):
    foreign_money_in: List[ForeignMoneyFlowItemSchema]
    foreign_money_out: List[ForeignMoneyFlowItemSchema]
    new_entries: List[DisclosedShareholderSchema]
    exits: List[DisclosedShareholderSchema]


class DomesticMoneyFlowItemSchema(BaseModel):
    symbol: str
    company_name: str
    sector: str
    previous_dii_holding: float
    latest_dii_holding: float
    change_pp: float
    mf_holding: float
    insurance_holding: float
    reporting_period: str


class DomesticMoneyFlowResponseSchema(BaseModel):
    domestic_accumulation: List[DomesticMoneyFlowItemSchema]
    domestic_distribution: List[DomesticMoneyFlowItemSchema]
    top_mutual_fund_holdings: List[DisclosedShareholderSchema]


class PromoterPledgeItemSchema(BaseModel):
    symbol: str
    company_name: str
    sector: str
    promoter_holding: float
    promoter_change_pp: float
    pledged_pct_of_promoter: float
    pledged_pct_of_total: float
    pledge_change_pp: float
    pledge_risk_category: str


class PromoterPledgeResponseSchema(BaseModel):
    critical_pledge_stocks: List[PromoterPledgeItemSchema]
    increasing_pledge_stocks: List[PromoterPledgeItemSchema]
    promoter_buying_stocks: List[PromoterPledgeItemSchema]
    promoter_selling_stocks: List[PromoterPledgeItemSchema]


class SectorOwnershipFlowSchema(BaseModel):
    sector: str
    avg_fii_change_pp: float
    avg_dii_change_pp: float
    accumulating_stocks_count: int
    distributing_stocks_count: int
    total_companies: int
    top_foreign_accumulated_stock: Optional[str] = None
    top_foreign_distributed_stock: Optional[str] = None


class OwnershipDashboardResponseSchema(BaseModel):
    market_flows_recent: List[MarketCashFlowSchema]
    sector_flows: List[SectorOwnershipFlowSchema]
    top_foreign_accumulation: List[ForeignMoneyFlowItemSchema]
    top_foreign_distribution: List[ForeignMoneyFlowItemSchema]
    critical_pledge_alerts: List[PromoterPledgeItemSchema]
    ownership_statistics: Dict[str, Any]


class QuadFactorResultSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    symbol: str
    trading_date: date
    technical_score: Optional[float] = None
    fundamental_score: Optional[float] = None
    news_impact_score: Optional[float] = None
    ownership_score: Optional[float] = None
    quad_alignment: str
    conviction_score: float
    synthesis_rationale: str
    key_risks: Optional[str] = None


class QuadFactorMatrixResponseSchema(BaseModel):
    total: int
    alignment_distribution: Dict[str, int]
    candidates: List[QuadFactorResultSchema]

