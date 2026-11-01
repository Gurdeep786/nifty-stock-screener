from pydantic import BaseModel, Field
from typing import Dict, Any, Optional


class StrategyConfigSchema(BaseModel):
    strategy_name: str
    description: Optional[str] = None
    is_enabled: bool = True
    weights: Dict[str, float]
    thresholds: Dict[str, Any]


class StrategyConfigUpdateSchema(BaseModel):
    weights: Optional[Dict[str, float]] = None
    thresholds: Optional[Dict[str, Any]] = None
    is_enabled: Optional[bool] = None

