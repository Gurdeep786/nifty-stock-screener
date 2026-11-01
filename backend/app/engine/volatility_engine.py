import numpy as np
import pandas as pd
from typing import Dict, Any


class VolatilityNormalizer:
    """
    Normalizes price movement and distance relative to the stock's own volatility baseline (ATR / HV),
    allowing fair cross-stock comparisons between ₹10 stocks and ₹2,000 stocks.
    """

    @staticmethod
    def normalize_metrics(
        close: pd.Series,
        open_p: pd.Series,
        atr_14: pd.Series,
        ema_20: pd.Series,
        resistance_20: pd.Series
    ) -> Dict[str, pd.Series]:
        """
        Computes volatility-normalized metrics for price change and distance.
        """
        # Daily return %
        pct_change = close.pct_change() * 100.0

        # ATR Percentage
        atr_pct = (atr_14 / close.replace(0, np.nan)) * 100.0

        # Candle body normalized by ATR (how many ATRs did price move today)
        move_rel_atr = (close - open_p) / atr_14.replace(0, np.nan)

        # Distance from EMA 20 in ATR multiples
        dist_ema20_atr = (close - ema_20) / atr_14.replace(0, np.nan)

        # Percentage distance from EMA 20
        dist_ema20_pct = ((close - ema_20) / close.replace(0, np.nan)) * 100.0

        # Distance from 20-day resistance in ATR multiples
        dist_breakout_atr = (close - resistance_20) / atr_14.replace(0, np.nan)
        dist_breakout_pct = ((close - resistance_20) / resistance_20.replace(0, np.nan)) * 100.0

        return {
            "pct_change": pct_change,
            "atr_pct": atr_pct,
            "move_rel_atr": move_rel_atr,
            "dist_ema20_atr": dist_ema20_atr,
            "dist_ema20_pct": dist_ema20_pct,
            "dist_breakout_atr": dist_breakout_atr,
            "dist_breakout_pct": dist_breakout_pct
        }

