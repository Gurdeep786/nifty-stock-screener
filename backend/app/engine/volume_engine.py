import numpy as np
import pandas as pd
from typing import Dict, Any, Optional


class AdaptiveVolumeEngine:
    """
    Computes individual relative volume baselines, historical percentiles,
    and acceleration metrics for each stock.
    Baseline statistics strictly exclude the current observation.
    """

    @staticmethod
    def classify_activity(percentile: Optional[float]) -> str:
        """Categorizes volume percentile according to Section 6.3."""
        if percentile is None or np.isnan(percentile):
            return "UNAVAILABLE"
        if percentile < 10.0:
            return "EXTREMELY_LOW"
        if percentile < 20.0:
            return "BELOW_NORMAL"
        if percentile <= 60.0:
            return "NORMAL"
        if percentile <= 80.0:
            return "ABOVE_NORMAL"
        if percentile <= 95.0:
            return "HIGH_UNUSUAL"
        return "EXTREMELY_UNUSUAL"

    @classmethod
    def compute_volume_metrics(cls, df: pd.DataFrame) -> pd.DataFrame:
        """
        Computes adaptive volume baselines and relative metrics.
        Input DataFrame must have: ['Date', 'Close', 'Open', 'Volume']
        """
        if df.empty:
            return pd.DataFrame()

        vol = df["Volume"].astype(float)
        close = df["Close"].astype(float)
        open_p = df["Open"].astype(float)

        out = pd.DataFrame(index=df.index)
        out["Date"] = df["Date"]

        # Shift volume by 1 to create baseline from prior sessions (excluding today)
        prior_vol = vol.shift(1)

        out["vol_sma_5"] = prior_vol.rolling(window=5, min_periods=5).mean()
        out["vol_sma_10"] = prior_vol.rolling(window=10, min_periods=10).mean()
        out["vol_sma_20"] = prior_vol.rolling(window=20, min_periods=20).mean()
        out["vol_sma_50"] = prior_vol.rolling(window=50, min_periods=50).mean()
        out["vol_sma_60"] = prior_vol.rolling(window=60, min_periods=60).mean()

        out["vol_median_20"] = prior_vol.rolling(window=20, min_periods=20).median()
        out["vol_std_20"] = prior_vol.rolling(window=20, min_periods=20).std()

        # Relative Volume (RVOL = Current Volume / Prior Baseline Volume)
        out["rvol_5"] = vol / out["vol_sma_5"].replace(0, np.nan)
        out["rvol_20"] = vol / out["vol_sma_20"].replace(0, np.nan)
        out["rvol_50"] = vol / out["vol_sma_50"].replace(0, np.nan)

        # Volume acceleration
        out["vol_accel_5_20"] = out["vol_sma_5"] / out["vol_sma_20"].replace(0, np.nan)
        out["vol_accel_10_50"] = out["vol_sma_10"] / out["vol_sma_50"].replace(0, np.nan)

        # Rolling 60-day percentile of current volume vs prior 60 sessions
        # For each session t, percentile = % of prior 60 sessions where V[t-i] < V[t]
        n_rows = len(df)
        percentiles = []
        classifications = []

        for i in range(n_rows):
            cur_v = vol.iloc[i]
            # Prior window of up to 60 days strictly excluding the current day
            start_idx = max(0, i - 60)
            window = vol.iloc[start_idx:i]

            # Require at least 20 historical sessions before computing a percentile baseline
            if len(window) < 20:
                pct = np.nan
            else:
                pct = (window < cur_v).mean() * 100.0

            percentiles.append(pct)
            classifications.append(cls.classify_activity(pct))

        out["volume_percentile_60"] = percentiles
        out["activity_classification"] = classifications

        # Price-volume dynamics: Distinguish day-over-day volume increase from genuine baseline volume expansion
        price_diff = close.diff()
        vol_diff = vol.diff()
        is_bullish_candle = close >= open_p
        is_bearish_candle = close < open_p

        # Day-over-day volume increase
        out["vol_dod_increase"] = vol_diff > 0

        # Genuine baseline volume expansion requires elevated RVOL (>= 1.25x baseline) AND day-over-day increase
        rvol_baseline = out["rvol_20"].fillna(out["rvol_5"])
        has_baseline_expansion = (rvol_baseline >= 1.25) & (vol_diff > 0)
        out["vol_expansion_bullish"] = is_bullish_candle & has_baseline_expansion
        out["vol_expansion_bearish"] = is_bearish_candle & has_baseline_expansion

        # Consecutive volume expansion count
        consec = []
        count = 0
        for vd in vol_diff:
            if pd.notnull(vd) and vd > 0:
                count += 1
            else:
                count = 0
            consec.append(count)
        out["consecutive_expansion_days"] = consec

        # Price-Volume relationship
        pv_rel = []
        for i in range(n_rows):
            pd_val = price_diff.iloc[i]
            vd_val = vol_diff.iloc[i]
            if pd.isnull(pd_val) or pd.isnull(vd_val):
                pv_rel.append("NEUTRAL")
            elif pd_val > 0 and vd_val > 0:
                pv_rel.append("RISING_PRICE_RISING_VOL")
            elif pd_val > 0 and vd_val <= 0:
                pv_rel.append("RISING_PRICE_FALLING_VOL")
            elif pd_val < 0 and vd_val > 0:
                pv_rel.append("FALLING_PRICE_RISING_VOL")
            elif pd_val < 0 and vd_val <= 0:
                pv_rel.append("FALLING_PRICE_FALLING_VOL")
            else:
                pv_rel.append("NEUTRAL")

        out["price_vol_relationship"] = pv_rel

        return out

