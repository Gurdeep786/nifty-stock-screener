from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class CustomScanRequest(BaseModel):
    universe_limit: int = Field(150, ge=20, le=505, description="Number of NSE stocks to scan (50, 150, or 500)")
    force_refresh: bool = Field(False, description="Force re-download fresh data from yfinance")

    # Price, Volume & Liquidity
    min_price: Optional[float] = Field(30.0, ge=0.0)
    max_price: Optional[float] = Field(None, ge=0.0)
    min_day_change_pct: Optional[float] = Field(None)
    min_avg_vol_30d: Optional[int] = Field(200000, ge=0)
    min_rvol_30d: Optional[float] = Field(None, ge=0.0)
    min_turnover_cr: Optional[float] = Field(None, ge=0.0)

    # Trend, Momentum, RS & Pullback
    min_perf_1m_pct: Optional[float] = Field(None)
    min_perf_3m_pct: Optional[float] = Field(None)
    min_rally_4m_pct: Optional[float] = Field(None, ge=0.0)
    max_pullback_pct: Optional[float] = Field(None, ge=0.0, le=100.0)
    min_rs_score: Optional[float] = Field(None, ge=0.0, le=99.0)
    above_10_sma: bool = False
    above_20_sma: bool = False
    sma_20_rising: bool = False
    above_21_ema: bool = False
    above_50_ema: bool = False
    above_200_ema: bool = False

    # VCP, Tightness & Purple Dots
    min_purple_dots_4m: Optional[int] = Field(None, ge=0)
    max_last_bar_range_pct: Optional[float] = Field(None, ge=0.0)
    require_vcp_contraction: bool = False

    # Entry Pattern Signals
    entry_signals: List[str] = Field(default_factory=list)
    signal_mode: Literal["ANY", "ALL"] = "ANY"


class CustomScanStockResult(BaseModel):
    symbol: str
    company_name: str
    sector: Optional[str] = None
    close: float
    day_change_pct: float
    volume: int
    avg_vol_30d: int
    rvol_30d: float
    turnover_cr: float
    perf_1m_pct: float
    perf_3m_pct: float
    rally_4m_pct: float
    pullback_pct: float
    rs_score: float
    purple_dots_4m: int
    last_bar_range_pct: float
    above_10_sma: bool
    above_20_sma: bool
    sma_20_rising: bool
    above_21_ema: bool
    above_50_ema: bool
    above_200_ema: bool
    vcp_contracting: bool
    suggested_sl_pct: float
    pos_size_1pct_risk: float
    entry_signals: List[str]


class MarketEnvironmentSummary(BaseModel):
    index_name: str = "NIFTY MIDCAP 50"
    index_close: Optional[float] = None
    index_sma_20: Optional[float] = None
    index_above_20_sma: Optional[bool] = None
    pct_above_20_sma: float
    pct_above_200_ema: float
    total_evaluated: int
    as_of_date: str


class CustomScanResponse(BaseModel):
    total_scanned: int
    total_matched: int
    from_cache: bool
    cache_age_minutes: float
    market_environment: MarketEnvironmentSummary
    results: List[CustomScanStockResult]

