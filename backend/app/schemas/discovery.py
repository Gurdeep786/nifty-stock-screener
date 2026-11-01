from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import date


class DiscoveryCandidateSchema(BaseModel):
    symbol: str
    company_name: Optional[str] = None
    trading_date: date
    rank_position: Optional[int] = None
    rank_category: str
    strategy_type: str
    final_score: float
    confidence_score: float
    risk_score: float
    is_selected: bool
    rejection_reason: Optional[str] = None
    latest_close: Optional[float] = None
    pct_change: Optional[float] = None
    rvol_20: Optional[float] = None
    turnover_cr: Optional[float] = None
    trend_state: Optional[str] = None
    breakout_state: Optional[str] = None
    rsi_14: Optional[float] = None
    adx_14: Optional[float] = None
    selection_evidence: Optional[Dict[str, Any]] = None
    technical_snapshot: Optional[Dict[str, Any]] = None


class DiscoveryListResponse(BaseModel):
    total: int
    strategy: str
    run_date: date
    candidates: List[DiscoveryCandidateSchema]

