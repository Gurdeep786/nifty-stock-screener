from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class StockSchema(BaseModel):
    symbol: str
    company_name: str
    isin: Optional[str] = None
    sector: Optional[str] = None
    industry: Optional[str] = None
    exchange: str = "NSE"
    is_active: bool = True
    status: str = "ACTIVE"
    data_status: str = "PENDING"


class UniverseSyncResponse(BaseModel):
    added: int
    updated: int
    removed: int
    total_active: int


class StockUniverseListResponse(BaseModel):
    total: int
    stocks: List[StockSchema]

