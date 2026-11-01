import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
from datetime import datetime, time


class IntradayTechnicalEngine:
    """
    Quantitative analysis engine for genuine intraday market data (1m / 5m / 15m intervals).
    Calculates Volume-Weighted Average Price (VWAP), Opening Range Breakout (ORB),
    Time-Adjusted Relative Volume (TARVOL), and Intraday Momentum.
    """

    @staticmethod
    def _extract_session_dates(df: pd.DataFrame) -> Optional[pd.Series]:
        """Helper to extract session dates from timestamp/datetime columns or DatetimeIndex."""
        if "timestamp" in df.columns:
            return pd.to_datetime(df["timestamp"]).dt.date
        elif "datetime" in df.columns:
            return pd.to_datetime(df["datetime"]).dt.date
        elif "date" in df.columns:
            return pd.to_datetime(df["date"]).dt.date
        elif isinstance(df.index, pd.DatetimeIndex):
            return pd.Series(df.index.date, index=df.index)
        return None

    @classmethod
    def calculate_vwap(cls, df: pd.DataFrame) -> pd.Series:
        """
        Calculates cumulative Volume-Weighted Average Price:
        VWAP_t = sum(TypicalPrice_i * Volume_i) / sum(Volume_i)
        where TypicalPrice = (High + Low + Close) / 3.
        Resets strictly by trading session whenever multi-session data is supplied.
        """
        vol_col = "volume" if "volume" in df.columns else ("Volume" if "Volume" in df.columns else None)
        if df.empty or vol_col is None:
            return pd.Series(dtype=float)

        high_col = "high" if "high" in df.columns else "High"
        low_col = "low" if "low" in df.columns else "Low"
        close_col = "close" if "close" in df.columns else "Close"

        high = df[high_col].astype(float)
        low = df[low_col].astype(float)
        close = df[close_col].astype(float)
        vol = df[vol_col].astype(float)

        typical_price = (high + low + close) / 3.0
        pv = typical_price * vol

        session_dates = cls._extract_session_dates(df)
        if session_dates is not None:
            # Group by session date so VWAP resets at the beginning of each trading day
            cum_pv = pv.groupby(session_dates).cumsum()
            cum_v = vol.groupby(session_dates).cumsum()
        else:
            cum_pv = pv.cumsum()
            cum_v = vol.cumsum()

        vwap = cum_pv / cum_v.replace(0, np.nan)
        return vwap

    @classmethod
    def calculate_opening_range_breakout(
        cls,
        df: pd.DataFrame,
        opening_bars: int = 3  # e.g., 3 x 5m = 15-minute Opening Range
    ) -> Dict[str, Any]:
        """
        Evaluates Opening Range Breakout (ORB) on genuine intraday candle series.
        If multi-session data is provided, strictly isolates the active session's opening candles.
        """
        if df.empty:
            return {
                "orb_status": "INSUFFICIENT_DATA",
                "orb_high": None,
                "orb_low": None,
                "breakout_direction": "NONE"
            }

        session_dates = cls._extract_session_dates(df)
        if session_dates is not None and len(session_dates) > 0:
            latest_session = session_dates.iloc[-1]
            session_df = df[session_dates == latest_session]
        else:
            session_df = df

        if len(session_df) < opening_bars:
            return {
                "orb_status": "INSUFFICIENT_DATA",
                "orb_high": None,
                "orb_low": None,
                "breakout_direction": "NONE"
            }

        col_map = {str(c).lower(): c for c in session_df.columns}
        high_col = col_map.get("high")
        low_col = col_map.get("low")
        close_col = col_map.get("close")

        if not (high_col and low_col and close_col):
            return {
                "orb_status": "INSUFFICIENT_DATA",
                "orb_high": None,
                "orb_low": None,
                "breakout_direction": "NONE"
            }

        opening_window = session_df.iloc[:opening_bars]
        raw_orb_high = opening_window[high_col].max()
        raw_orb_low = opening_window[low_col].min()
        latest_candle = session_df.iloc[-1]
        raw_close = latest_candle[close_col]

        if pd.isna(raw_orb_high) or pd.isna(raw_orb_low) or pd.isna(raw_close):
            return {
                "orb_status": "INSUFFICIENT_DATA",
                "orb_high": None,
                "orb_low": None,
                "breakout_direction": "NONE"
            }

        orb_high = float(raw_orb_high)
        orb_low = float(raw_orb_low)
        current_close = float(raw_close)

        orb_range = orb_high - orb_low
        status = "WITHIN_ORB"
        direction = "NONE"

        if current_close > orb_high:
            status = "BULLISH_ORB_BREAKOUT"
            direction = "BULLISH"
        elif current_close < orb_low:
            status = "BEARISH_ORB_BREAKDOWN"
            direction = "BEARISH"

        return {
            "orb_status": status,
            "orb_high": round(orb_high, 2),
            "orb_low": round(orb_low, 2),
            "orb_range_pct": round((orb_range / orb_low * 100.0) if orb_low > 0 else 0.0, 2),
            "breakout_direction": direction,
            "current_close": round(current_close, 2)
        }

    @staticmethod
    def calculate_time_adjusted_rvol(
        current_cumulative_vol: float,
        expected_cumulative_vol_at_time: float
    ) -> Optional[float]:
        """
        Calculates time-matched relative volume:
        TARVOL = CurrentCumulativeVol(t) / MeanHistoricalCumulativeVol(t).
        Avoids the midday-lull distortion present when comparing intraday volume to EOD volume.
        """
        if expected_cumulative_vol_at_time is None or expected_cumulative_vol_at_time <= 0:
            return None
        if current_cumulative_vol is None or np.isnan(current_cumulative_vol):
            return None
        return round(current_cumulative_vol / expected_cumulative_vol_at_time, 2)

