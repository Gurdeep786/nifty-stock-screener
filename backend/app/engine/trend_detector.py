import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional


class TrendDetector:
    """
    Evaluates multi-factor trend classification using EMA alignment,
    EMA slope, ADX strength, and directional movement.
    """

    @classmethod
    def detect_trend(
        cls,
        close: float,
        ema_20: Optional[float],
        ema_50: Optional[float],
        ema_200: Optional[float],
        ema_20_prior: Optional[float],
        adx_14: Optional[float],
        plus_di: Optional[float],
        minus_di: Optional[float],
        rsi_14: Optional[float]
    ) -> Dict[str, Any]:
        """
        Classifies trend state into:
        - STRONG_BULLISH
        - BULLISH
        - EARLY_BULLISH
        - SIDEWAYS
        - EARLY_BEARISH
        - BEARISH
        - STRONG_BEARISH
        """
        evidence: List[str] = []

        has_ema20 = ema_20 is not None and not np.isnan(ema_20) and not np.isinf(ema_20)
        has_ema50 = ema_50 is not None and not np.isnan(ema_50) and not np.isinf(ema_50)
        has_adx = adx_14 is not None and not np.isnan(adx_14) and not np.isinf(adx_14)
        has_rsi = rsi_14 is not None and not np.isnan(rsi_14) and not np.isinf(rsi_14)
        has_plus_di = plus_di is not None and not np.isnan(plus_di) and not np.isinf(plus_di)
        has_minus_di = minus_di is not None and not np.isnan(minus_di) and not np.isinf(minus_di)
        has_prior_ema = ema_20_prior is not None and not np.isnan(ema_20_prior) and not np.isinf(ema_20_prior) and ema_20_prior > 0

        if not (has_ema20 and has_ema50):
            return {
                "trend_state": "INSUFFICIENT_DATA",
                "trend_score": None,
                "bullish_trend_score": None,
                "bearish_trend_score": None,
                "ema_slope_pct": None,
                "evidence": ["Insufficient EMA history (EMA 20 or EMA 50 unavailable)"]
            }

        # Calculate slope of EMA 20
        ema_slope_pct: Optional[float] = None
        if has_prior_ema:
            ema_slope_pct = ((ema_20 - ema_20_prior) / ema_20_prior) * 100.0

        has_200 = ema_200 is not None and not np.isnan(ema_200) and ema_200 > 0

        # Check alignments
        bullish_alignment = ema_20 > ema_50 and (not has_200 or ema_50 > ema_200)
        bearish_alignment = ema_20 < ema_50 and (not has_200 or ema_50 < ema_200)
        price_above_all = close > ema_20 and close > ema_50 and (not has_200 or close > ema_200)
        price_below_all = close < ema_20 and close < ema_50 and (not has_200 or close < ema_200)

        # ADX trend presence (ADX >= 25 indicates established trend, < 20 indicates weak/sideways)
        strong_adx = has_adx and adx_14 >= 25.0
        weak_adx = not has_adx or adx_14 < 20.0

        if bullish_alignment:
            evidence.append("EMA Alignment: Bullish (20 > 50 > 200)")
        elif bearish_alignment:
            evidence.append("EMA Alignment: Bearish (20 < 50 < 200)")
        else:
            evidence.append("EMA Alignment: Mixed / Tangled")

        if ema_slope_pct is not None:
            if ema_slope_pct > 0.2:
                evidence.append(f"EMA20 Slope: Positive (+{ema_slope_pct:.2f}%)")
            elif ema_slope_pct < -0.2:
                evidence.append(f"EMA20 Slope: Negative ({ema_slope_pct:.2f}%)")
            else:
                evidence.append("EMA20 Slope: Flat")
        else:
            evidence.append("EMA20 Slope: Unavailable (prior EMA unavailable)")

        if has_adx and has_plus_di and has_minus_di:
            evidence.append(f"ADX(14): {adx_14:.1f} (+DI={plus_di:.1f}, -DI={minus_di:.1f})")
        else:
            evidence.append("ADX/DI directional indicators unavailable")

        di_bullish = (plus_di > minus_di) if (has_plus_di and has_minus_di) else False
        di_bearish = (minus_di > plus_di) if (has_plus_di and has_minus_di) else False
        rsi_bullish = (rsi_14 > 50.0) if has_rsi else False
        rsi_bearish = (rsi_14 < 50.0) if has_rsi else False

        # Classification logic
        if price_above_all and bullish_alignment and strong_adx and di_bullish and (ema_slope_pct is not None and ema_slope_pct > 0.1):
            state = "STRONG_BULLISH"
            bullish_score = 95.0
            bearish_score = 10.0
        elif close > ema_20 and close > ema_50 and di_bullish and (ema_slope_pct is None or ema_slope_pct >= 0) and not weak_adx:
            state = "BULLISH"
            bullish_score = 80.0
            bearish_score = 25.0
        elif price_below_all and bearish_alignment and strong_adx and di_bearish and (ema_slope_pct is not None and ema_slope_pct < -0.1):
            state = "STRONG_BEARISH"
            bullish_score = 10.0
            bearish_score = 95.0
        elif close < ema_20 and close < ema_50 and di_bearish and (ema_slope_pct is None or ema_slope_pct <= 0) and not weak_adx:
            state = "BEARISH"
            bullish_score = 25.0
            bearish_score = 80.0
        elif ema_slope_pct is not None and abs(ema_slope_pct) <= 0.05:
            state = "SIDEWAYS"
            bullish_score = 50.0
            bearish_score = 50.0
        elif (close > ema_20) and rsi_bullish and (ema_slope_pct is not None and ema_slope_pct > 0.05):
            state = "EARLY_BULLISH"
            bullish_score = 65.0
            bearish_score = 35.0
        elif (close < ema_20) and rsi_bearish and (ema_slope_pct is not None and ema_slope_pct < -0.05):
            state = "EARLY_BEARISH"
            bullish_score = 35.0
            bearish_score = 65.0
        else:
            state = "SIDEWAYS"
            bullish_score = 50.0
            bearish_score = 50.0

        return {
            "trend_state": state,
            "trend_score": bullish_score,
            "bullish_trend_score": bullish_score,
            "bearish_trend_score": bearish_score,
            "ema_slope_pct": round(ema_slope_pct, 3) if ema_slope_pct is not None else None,
            "evidence": evidence
        }
