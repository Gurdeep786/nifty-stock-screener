from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional
from datetime import datetime


class WatchlistStockInput(BaseModel):
    symbol: str
    company_name: Optional[str] = None
    sector: Optional[str] = None
    close: Optional[float] = None
    saved_price: Optional[float] = None
    day_change_pct: Optional[float] = None
    perf_1m_pct: Optional[float] = None
    perf_3m_pct: Optional[float] = None
    rs_score: Optional[float] = None
    rvol_30d: Optional[float] = None
    turnover_cr: Optional[float] = None
    vcp_score: Optional[float] = None
    purple_dots_4m: Optional[int] = 0
    last_bar_range_pct: Optional[float] = None
    entry_signals: Optional[List[str]] = []
    notes: Optional[str] = None


class WatchlistSaveRequest(BaseModel):
    items: List[WatchlistStockInput] = Field(..., min_length=1)
    scan_source: str = "Custom Swing Scan"
    sync_to_google_sheet: bool = True


class WatchlistUpdateNotesRequest(BaseModel):
    notes: str = ""


class WatchlistItemSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    symbol: str
    company_name: Optional[str] = None
    sector: Optional[str] = None
    saved_price: Optional[float] = None
    day_change_pct: Optional[float] = None
    perf_1m_pct: Optional[float] = None
    perf_3m_pct: Optional[float] = None
    rs_score: Optional[float] = None
    rvol_30d: Optional[float] = None
    turnover_cr: Optional[float] = None
    vcp_score: Optional[float] = None
    purple_dots_4m: Optional[int] = 0
    last_bar_range_pct: Optional[float] = None
    entry_signals: Optional[List[str]] = []
    scan_source: str
    notes: Optional[str] = None
    google_sheet_synced: bool = False
    google_sheet_synced_at: Optional[datetime] = None
    saved_at: datetime
    updated_at: datetime


class WatchlistSheetConfigSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    sheet_url: Optional[str] = None
    webhook_url: Optional[str] = None
    auto_sync_enabled: bool = True
    updated_at: Optional[datetime] = None


class WatchlistSheetConfigUpdate(BaseModel):
    sheet_url: Optional[str] = None
    webhook_url: Optional[str] = None
    auto_sync_enabled: bool = True


class WatchlistListResponse(BaseModel):
    total: int
    items: List[WatchlistItemSchema]
    sheet_config: WatchlistSheetConfigSchema


class WatchlistSaveResponse(BaseModel):
    saved_count: int
    added_count: int
    updated_count: int
    google_sheet_synced: bool
    google_sheet_message: Optional[str] = None
    items: List[WatchlistItemSchema]
