from pydantic import BaseModel
from typing import List, Dict, Any, Optional


class StockExplanationResponse(BaseModel):
    symbol: str
    is_selected: bool
    summary: str
    opportunity_score: float
    risk_score: float
    confidence_score: float
    positive_factors: List[str]
    caution_factors: List[str]
    technical_evidence: List[str]
    rejection_reason: Optional[str] = None
    intraday_disclosure: str

