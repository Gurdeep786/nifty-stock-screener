from typing import List, Dict, Any, Optional
from datetime import date, datetime
from pydantic import BaseModel, Field, ConfigDict, model_validator


class ScoringWeightsConfigSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    config_name: str = "DEFAULT"
    version: int = 1
    is_active: bool = True
    technical_weight: float = Field(0.30, ge=0.0, le=1.0)
    fundamental_weight: float = Field(0.30, ge=0.0, le=1.0)
    news_weight: float = Field(0.20, ge=0.0, le=1.0)
    ownership_weight: float = Field(0.20, ge=0.0, le=1.0)
    sector_weight: float = Field(0.00, ge=0.0, le=1.0)  # Disabled until Part 5

    min_confidence_threshold: float = Field(40.0, ge=0.0, le=100.0)
    min_valid_modules_required: int = Field(2, ge=1, le=5)
    bullish_threshold: float = Field(65.0, ge=0.0, le=100.0)
    bearish_threshold: float = Field(40.0, ge=0.0, le=100.0)

    risk_threshold_low: float = Field(25.0, ge=0.0, le=100.0)
    risk_threshold_moderate: float = Field(50.0, ge=0.0, le=100.0)
    risk_threshold_high: float = Field(75.0, ge=0.0, le=100.0)
    updated_at: Optional[datetime] = None

    @model_validator(mode="after")
    def validate_weights_sum(self):
        total = round(
            self.technical_weight + self.fundamental_weight +
            self.news_weight + self.ownership_weight + self.sector_weight,
            4
        )
        if total != 1.000:
            raise ValueError(f"Active dimension weights must sum to exactly 1.0 (got {total})")
        return self


class UpdateScoringConfigSchema(BaseModel):
    technical_weight: Optional[float] = Field(None, ge=0.0, le=1.0)
    fundamental_weight: Optional[float] = Field(None, ge=0.0, le=1.0)
    news_weight: Optional[float] = Field(None, ge=0.0, le=1.0)
    ownership_weight: Optional[float] = Field(None, ge=0.0, le=1.0)
    sector_weight: Optional[float] = Field(None, ge=0.0, le=1.0)
    min_confidence_threshold: Optional[float] = Field(None, ge=0.0, le=100.0)
    min_valid_modules_required: Optional[int] = Field(None, ge=1, le=5)
    bullish_threshold: Optional[float] = Field(None, ge=0.0, le=100.0)
    bearish_threshold: Optional[float] = Field(None, ge=0.0, le=100.0)


class CombinedStockResultSummarySchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    symbol: str
    company_name: Optional[str] = None
    sector: Optional[str] = None
    industry: Optional[str] = None
    analysis_date: date
    as_of_date: date
    combined_score: Optional[float] = None
    opportunity_rank: Optional[int] = None
    classification: str
    matrix_category: str
    is_eligible: bool
    ineligibility_reason: Optional[str] = None

    # Individual Dimension Scores
    technical_score: Optional[float] = None
    fundamental_score: Optional[float] = None
    news_score: Optional[float] = None
    ownership_score: Optional[float] = None
    sector_score: Optional[float] = None
    sector_status: str = "NOT_AVAILABLE"

    # Risk and Confidence
    risk_score: float
    risk_category: str
    confidence_score: float
    confidence_category: str
    completeness_pct: float
    freshness_days: int

    matched_categories: List[str] = []
    created_at: datetime

    # News & Catalyst Transparency
    key_catalysts: Optional[List[str]] = None
    latest_news_headline: Optional[str] = None
    latest_news_sentiment: Optional[str] = None
    latest_news_items: Optional[List[Dict[str, Any]]] = None


class CombinedStockResultDetailSchema(CombinedStockResultSummarySchema):
    active_weights: Dict[str, float]
    effective_weights: Dict[str, float]
    missing_modules: Optional[List[str]] = None

    correlation_penalty: float = 0.0
    correlation_notes: Optional[List[str]] = None

    risk_breakdown: Optional[Dict[str, Any]] = None
    major_risk_factors: Optional[List[str]] = None

    module_availability: Dict[str, bool]
    missing_critical_fields: Optional[List[str]] = None

    positive_evidence: Optional[List[str]] = None
    negative_evidence: Optional[List[str]] = None
    key_catalysts: Optional[List[str]] = None
    warning_signals: Optional[List[str]] = None

    ai_summary: str
    ai_strengths: Optional[List[str]] = None
    ai_weaknesses: Optional[List[str]] = None
    invalidation_conditions: Optional[List[str]] = None
    evidence_hash: Optional[str] = None

    # Full News Intelligence Dossier for Deep Dive
    news_articles: Optional[List[Dict[str, Any]]] = None


class CombinedAnalysisRunSummarySchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    run_uuid: str
    run_date: date
    started_at: datetime
    completed_at: Optional[datetime] = None
    status: str
    total_stocks: int
    eligible_stocks: int
    bullish_count: int
    bearish_count: int
    high_risk_count: int
    insufficient_data_count: int
    engine_version: str
    config_version: int
    error_message: Optional[str] = None


class StartRunRequestSchema(BaseModel):
    as_of_date: Optional[date] = None
    strategy_type: str = "SWING"
    run_background: bool = False


class PaginatedCombinedResultsSchema(BaseModel):
    total: int
    page: int
    limit: int
    pages: int
    results: List[CombinedStockResultSummarySchema]
    run_summary: Optional[CombinedAnalysisRunSummarySchema] = None


class ComparisonMetricDiffSchema(BaseModel):
    current_value: Optional[float] = None
    previous_value: Optional[float] = None
    diff: Optional[float] = None


class StockComparisonResponseSchema(BaseModel):
    symbol: str
    company_name: Optional[str] = None
    current_run: Optional[CombinedStockResultDetailSchema] = None
    previous_run: Optional[CombinedStockResultDetailSchema] = None
    combined_score_diff: Optional[float] = None
    risk_score_diff: Optional[float] = None
    confidence_score_diff: Optional[float] = None
    classification_changed: bool = False
    previous_classification: Optional[str] = None
    current_classification: Optional[str] = None
    change_summary: str

