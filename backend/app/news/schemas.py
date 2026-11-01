from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime, date


class NewsSourceSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    source_id: str
    name: str
    source_type: str
    base_url: Optional[str] = None
    reliability_score: float
    is_active: bool


class CompanyNewsMappingSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    symbol: str
    company_name: Optional[str] = None
    relationship_type: str  # PRIMARY_SUBJECT, SUPPLIER, CUSTOMER, COMPETITOR, BENEFICIARY, AFFECTED
    impact_direction: str   # VERY_POSITIVE, POSITIVE, NEUTRAL, NEGATIVE, VERY_NEGATIVE, UNCERTAIN
    impact_magnitude: float
    confidence: float
    reasoning: str
    transmission_channel: Optional[str] = None
    expected_duration: str


class SectorNewsMappingSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sector: str
    impact_direction: str
    impact_magnitude: float
    reasoning: str


class NewsImpactAnalysisSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    company_impact_score: float
    sector_impact_score: float
    market_impact_score: float
    overall_impact_direction: str
    confidence_score: float
    business_impact_explanation: str
    market_reaction_explanation: str
    risks_and_uncertainties: Optional[str] = None


class NewsArticleSummarySchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: Optional[int] = None
    source_id: str
    source_name: Optional[str] = None
    headline: str
    summary: Optional[str] = None
    source_url: str
    author: Optional[str] = None
    published_at: datetime
    event_date: date
    category: str
    sentiment: str
    sentiment_score: float
    importance_score: float
    freshness_status: str
    mapped_symbols: List[str] = []


class NewsArticleDetailSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: Optional[int] = None
    source_id: str
    source_name: Optional[str] = None
    headline: str
    summary: Optional[str] = None
    content: Optional[str] = None
    source_url: str
    author: Optional[str] = None
    published_at: datetime
    retrieved_at: datetime
    event_date: date
    category: str
    sentiment: str
    sentiment_score: float
    importance_score: float
    freshness_status: str
    company_mappings: List[CompanyNewsMappingSchema] = []
    sector_mappings: List[SectorNewsMappingSchema] = []
    impact_analysis: Optional[NewsImpactAnalysisSchema] = None


class NewsEventSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_uuid: str
    title: str
    event_category: str
    first_published_at: datetime
    last_updated_at: datetime
    article_count: int
    primary_sector: Optional[str] = None
    primary_symbol: Optional[str] = None
    is_breaking: bool
    significance_score: float
    ai_summary: Optional[str] = None
    articles: List[NewsArticleSummarySchema] = []


class GlobalEventSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    title: str
    category: str  # US_ECONOMY, CHINA, CRUDE_OIL, GEOPOLITICS, INDIAN_ECONOMY
    event_date: date
    what_happened: str
    why_it_matters: str
    affected_sectors: List[Dict[str, Any]]
    affected_companies: List[Dict[str, Any]]
    impact_direction: str
    impact_horizon: str
    evidence: str
    uncertainties: str
    source_references: Optional[List[Dict[str, Any]]] = None


class NewsFeedResponseSchema(BaseModel):
    total: int
    page: int
    limit: int
    articles: List[NewsArticleSummarySchema]


class SectorTrendSummarySchema(BaseModel):
    sector: str
    positive_count: int
    negative_count: int
    neutral_count: int
    net_sentiment: float
    top_driver: str
    affected_stocks: List[str]


class NewsDashboardResponseSchema(BaseModel):
    breaking_events: List[NewsEventSchema]
    global_macro_events: List[GlobalEventSchema]
    sector_trends: List[SectorTrendSummarySchema]
    recent_feed: List[NewsArticleSummarySchema]
    market_sentiment_summary: Dict[str, Any]


class StockNewsIntelligenceSchema(BaseModel):
    symbol: str
    company_name: str
    active_articles_count: int
    net_sentiment: str
    net_sentiment_score: float
    latest_catalyst: Optional[str] = None
    ai_synthesis: Dict[str, Any]  # what_happened, why_it_matters, financial_impact, market_reaction, risks
    articles: List[NewsArticleDetailSchema]


class TriFactorResultSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    symbol: str
    trading_date: date
    technical_score: Optional[float] = None
    technical_trend: Optional[str] = None
    fundamental_score: Optional[float] = None
    fundamental_category: Optional[str] = None
    news_impact_score: Optional[float] = None
    news_sentiment: Optional[str] = None
    active_news_count: int
    tri_factor_alignment: str
    combined_conviction_score: float
    synthesis_rationale: str
    key_risks: Optional[str] = None


class TriFactorMatrixResponseSchema(BaseModel):
    total: int
    alignment_distribution: Dict[str, int]
    candidates: List[TriFactorResultSchema]

