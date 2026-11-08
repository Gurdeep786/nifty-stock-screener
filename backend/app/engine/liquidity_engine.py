import numpy as np
import pandas as pd
from typing import Dict, Any, Optional

CRORE_INR = 10_000_000.0  # 1 Crore = 10,000,000 INR


class LiquidityEngine:
    """
    Evaluates market liquidity independently of raw share volume using traded rupee turnover.
    """

    @staticmethod
    def classify_liquidity_tier(avg_turnover_inr: Optional[float]) -> str:
        """Classifies liquidity based on average daily turnover in INR."""
        if avg_turnover_inr is None:
            return "UNAVAILABLE"

        try:
            value = float(avg_turnover_inr)
        except (TypeError, ValueError):
            return "UNAVAILABLE"

        if not np.isfinite(value):
            return "UNAVAILABLE"

        cr = value / CRORE_INR
        if cr >= 100.0:
            return "VERY_HIGH"
        if cr >= 25.0:
            return "HIGH"
        if cr >= 5.0:
            return "MODERATE"
        if cr >= 1.0:
            return "LOW"
        return "VERY_LOW"

    @classmethod
    def compute_liquidity_metrics(
        cls,
        df: pd.DataFrame,
        min_turnover_cr: float = 1.0
    ) -> pd.DataFrame:
        """
        Computes traded turnover, moving averages, and liquidity tier.
        Input DataFrame must have: ['Date', 'Close', 'Volume', 'Traded_Value' (optional)]
        """
        if df.empty:
            return pd.DataFrame()

        close = df["Close"].astype(float)
        vol = df["Volume"].astype(float)

        if "Traded_Value" in df.columns and df["Traded_Value"].notnull().any():
            turnover = df["Traded_Value"].astype(float).fillna(close * vol)
            turnover = turnover.where(turnover > 0, close * vol)
        else:
            turnover = close * vol

        out = pd.DataFrame(index=df.index)
        out["Date"] = df["Date"]

        out["avg_turnover_5d"] = turnover.rolling(window=5, min_periods=5).mean()
        out["avg_turnover_10d"] = turnover.rolling(window=10, min_periods=10).mean()
        out["avg_turnover_20d"] = turnover.rolling(window=20, min_periods=20).mean()
        out["avg_turnover_50d"] = turnover.rolling(window=50, min_periods=50).mean()
        out["median_turnover_20d"] = turnover.rolling(window=20, min_periods=20).median()
        out["avg_share_volume_20d"] = vol.rolling(window=20, min_periods=20).mean()

        tiers = []
        meets_min = []
        min_turnover_inr = min_turnover_cr * CRORE_INR

        for t in out["avg_turnover_20d"]:
            tier = cls.classify_liquidity_tier(t)
            tiers.append(tier)
            meets_min.append(bool(t is not None and not np.isnan(t) and not np.isinf(t) and t >= min_turnover_inr))

        out["liquidity_tier"] = tiers
        out["meets_minimum_liquidity"] = meets_min

        # Preserved empty fields when exchange delivery / spread data is not supplied
        out["delivery_pct"] = df["Delivery_Pct"] if "Delivery_Pct" in df.columns else np.nan
        out["bid_ask_spread_bps"] = df["Spread_Bps"] if "Spread_Bps" in df.columns else np.nan
        out["market_depth_ratio"] = np.nan
        out["estimated_slippage_bps"] = np.nan

        return out

