from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import date


class TechnicalIndicatorSchema(BaseModel):
    symbol: str
    trading_date: date
    ema_9: Optional[float] = None
    ema_20: Optional[float] = None
    ema_50: Optional[float] = None
    ema_100: Optional[float] = None
    ema_200: Optional[float] = None
    sma_20: Optional[float] = None
    sma_50: Optional[float] = None
    sma_200: Optional[float] = None
    rsi_14: Optional[float] = None
    macd: Optional[float] = None
    macd_signal: Optional[float] = None
    macd_hist: Optional[float] = None
    roc_10: Optional[float] = None
    adx_14: Optional[float] = None
    plus_di_14: Optional[float] = None
    minus_di_14: Optional[float] = None
    atr_14: Optional[float] = None
    atr_pct: Optional[float] = None
    bb_upper: Optional[float] = None
    bb_middle: Optional[float] = None
    bb_lower: Optional[float] = None
    bb_width: Optional[float] = None
    hist_volatility_20: Optional[float] = None
    high_20d: Optional[float] = None
    low_20d: Optional[float] = None
    high_50d: Optional[float] = None
    low_50d: Optional[float] = None


class VolumeAnalysisSchema(BaseModel):
    symbol: str
    trading_date: date
    vol_sma_5: Optional[float] = None
    vol_sma_10: Optional[float] = None
    vol_sma_20: Optional[float] = None
    vol_sma_50: Optional[float] = None
    vol_median_20: Optional[float] = None
    rvol_5: Optional[float] = None
    rvol_20: Optional[float] = None
    rvol_50: Optional[float] = None
    volume_percentile_60: Optional[float] = None
    activity_classification: Optional[str] = None
    vol_accel_5_20: Optional[float] = None
    consecutive_expansion_days: Optional[int] = 0
    vol_expansion_bullish: Optional[bool] = False
    vol_expansion_bearish: Optional[bool] = False
    price_vol_relationship: Optional[str] = None


class LiquidityAnalysisSchema(BaseModel):
    symbol: str
    trading_date: date
    avg_turnover_20d: Optional[float] = None
    avg_turnover_20d_cr: Optional[float] = None
    avg_turnover_50d: Optional[float] = None
    median_turnover_20d: Optional[float] = None
    avg_share_volume_20d: Optional[float] = None
    liquidity_tier: Optional[str] = None
    delivery_pct: Optional[float] = None
    bid_ask_spread_bps: Optional[float] = None
    meets_minimum_liquidity: bool = True


class TrendAnalysisSchema(BaseModel):
    symbol: str
    trading_date: date
    trend_state: str
    trend_score: Optional[float] = None
    ema_alignment: str
    ema_20_slope_pct: Optional[float] = None
    evidence: List[str]


class BreakoutAnalysisSchema(BaseModel):
    symbol: str
    trading_date: date
    breakout_state: str
    breakout_level: Optional[float] = None
    breakdown_level: Optional[float] = None
    distance_pct: Optional[float] = None
    atr_distance: Optional[float] = None
    volume_confirmed: bool
    evidence: List[str]

