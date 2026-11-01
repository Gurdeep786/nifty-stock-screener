import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional


class BreakoutDetector:
    """
    Detects breakouts and breakdowns against 20-day and 50-day structural levels.
    Guarantees baseline resistance/support levels strictly exclude the current session.
    """

    @classmethod
    def evaluate_breakout(
        cls,
        high: float,
        low: float,
        close: float,
        open_p: float,
        resistance_20: float,
        support_20: float,
        resistance_50: Optional[float],
        support_50: Optional[float],
        rvol_20: Optional[float],
        atr_14: Optional[float],
        min_rvol_threshold: float = 1.5
    ) -> Dict[str, Any]:
        """
        Evaluates current session price and volume against prior historical levels.
        """
        evidence: List[str] = []

        has_res = resistance_20 is not None and not np.isnan(resistance_20) and not np.isinf(resistance_20) and resistance_20 > 0
        has_sup = support_20 is not None and not np.isnan(support_20) and not np.isinf(support_20) and support_20 > 0
        has_atr = atr_14 is not None and not np.isnan(atr_14) and not np.isinf(atr_14) and atr_14 > 0
        has_rvol = rvol_20 is not None and not np.isnan(rvol_20) and not np.isinf(rvol_20) and rvol_20 >= 0

        if not (has_res and has_sup and has_atr and has_rvol):
            missing = []
            if not has_res: missing.append("20d resistance")
            if not has_sup: missing.append("20d support")
            if not has_atr: missing.append("ATR(14)")
            if not has_rvol: missing.append("RVOL(20)")
            return {
                "breakout_state": "UNCONFIRMED_DATA",
                "breakout_score": None,
                "bullish_breakout_score": None,
                "bearish_breakdown_score": None,
                "breakout_level": round(float(resistance_20), 2) if has_res else None,
                "breakdown_level": round(float(support_20), 2) if has_sup else None,
                "distance_pct": None,
                "atr_distance": None,
                "volume_confirmed": False,
                "evidence": [f"Breakout evaluation unconfirmed: Missing critical input ({', '.join(missing)})"]
            }

        effective_atr = atr_14
        distance_to_res_pct = ((close - resistance_20) / resistance_20) * 100.0
        distance_to_sup_pct = ((close - support_20) / support_20) * 100.0
        atr_res_dist = (close - resistance_20) / effective_atr
        atr_sup_dist = (close - support_20) / effective_atr
        volume_confirmed = bool(rvol_20 >= min_rvol_threshold)

        upper_wick = high - max(close, open_p)
        lower_wick = min(close, open_p) - low

        # Precedence Hierarchy:
        # 1. Bullish Breakouts (Close > Resistance)
        # 2. Bearish Breakdowns (Close < Support) - placed before approaching checks to prevent collision
        # 3. Upper Rejection / Failed Breakout (High poked above Resistance, but Close rejected below)
        # 4. Lower Rejection / Failed Breakdown (Low poked below Support, but Close bounced back above)
        # 5. Approaching 20d Resistance (near Resistance from below)
        # 6. Approaching 20d Support (near Support from above)
        # 7. Consolidating within range

        if close > resistance_20:
            if volume_confirmed and close >= open_p:
                state = "CONFIRMED_BREAKOUT"
                bullish_score = 95.0
                bearish_score = 10.0
                evidence.append(f"Confirmed 20d High Breakout (Close={close:.2f} > Res={resistance_20:.2f}) with RVOL={rvol_20:.2f}x >= {min_rvol_threshold}x")
            elif low <= (resistance_20 + (0.15 * effective_atr)) and close >= resistance_20 and (high - low) <= (0.85 * effective_atr) and rvol_20 < 1.0:
                state = "BREAKOUT_RETEST"
                bullish_score = 80.0
                bearish_score = 20.0
                evidence.append(f"Breakout Retest: Low touched support/resistance level ({resistance_20:.2f}) on light volume ({rvol_20:.2f}x) and held")
            else:
                state = "BREAKOUT_CANDIDATE"
                bullish_score = 75.0
                bearish_score = 25.0
                evidence.append(f"Breakout above 20d Res ({resistance_20:.2f}), but volume unconfirmed (RVOL={rvol_20:.2f}x < {min_rvol_threshold}x)")
        elif close < support_20:
            if volume_confirmed and close <= open_p:
                state = "CONFIRMED_BREAKDOWN"
                bullish_score = 10.0
                bearish_score = 95.0
                evidence.append(f"Confirmed 20d Low Breakdown (Close={close:.2f} < Sup={support_20:.2f}) with RVOL={rvol_20:.2f}x")
            elif high >= (support_20 - (0.15 * effective_atr)) and close <= support_20 and (high - low) <= (0.85 * effective_atr) and rvol_20 < 1.0:
                state = "BREAKDOWN_RETEST"
                bullish_score = 20.0
                bearish_score = 80.0
                evidence.append(f"Breakdown Retest: High touched breakdown level ({support_20:.2f}) on light volume ({rvol_20:.2f}x) and failed")
            else:
                state = "BREAKDOWN_CANDIDATE"
                bullish_score = 25.0
                bearish_score = 75.0
                evidence.append(f"Breakdown below 20d Sup ({support_20:.2f}), unconfirmed volume (RVOL={rvol_20:.2f}x < {min_rvol_threshold}x)")
        elif high > resistance_20 and close <= resistance_20:
            if upper_wick >= (0.25 * effective_atr):
                state = "FAILED_BREAKOUT"
                bullish_score = 30.0
                bearish_score = 70.0
                evidence.append(f"Failed Breakout / Upper Rejection: High tested {high:.2f} above {resistance_20:.2f}, but Close rejected to {close:.2f} (wick={upper_wick:.2f})")
            else:
                state = "APPROACHING"
                bullish_score = 65.0
                bearish_score = 35.0
                evidence.append(f"High reached resistance {resistance_20:.2f}; resting within range")
        elif low < support_20 and close >= support_20:
            if lower_wick >= (0.25 * effective_atr):
                state = "FAILED_BREAKDOWN"
                bullish_score = 70.0
                bearish_score = 30.0
                evidence.append(f"Failed Breakdown / Bear Trap: Low tested {low:.2f} below {support_20:.2f}, but Close bounced to {close:.2f} (tail={lower_wick:.2f})")
            else:
                state = "APPROACHING_SUPPORT"
                bullish_score = 35.0
                bearish_score = 65.0
                evidence.append(f"Low reached support {support_20:.2f}; resting within range")
        elif close >= (resistance_20 * 0.985):
            state = "APPROACHING"
            bullish_score = 70.0
            bearish_score = 30.0
            evidence.append(f"Approaching 20d Resistance: {abs(distance_to_res_pct):.2f}% below {resistance_20:.2f}")
        elif close <= (support_20 * 1.015):
            state = "APPROACHING_SUPPORT"
            bullish_score = 30.0
            bearish_score = 70.0
            evidence.append(f"Approaching 20d Support: {abs(distance_to_sup_pct):.2f}% above {support_20:.2f}")
        else:
            state = "CONSOLIDATING"
            bullish_score = 50.0
            bearish_score = 50.0
            evidence.append(f"Within 20d Range [{support_20:.2f} - {resistance_20:.2f}]")

        if resistance_50 and close > resistance_50:
            bullish_score = min(100.0, bullish_score + 5.0)
            evidence.append(f"Also cleared 50-day Major Resistance ({resistance_50:.2f})")
        if support_50 and close < support_50:
            bearish_score = min(100.0, bearish_score + 5.0)
            evidence.append(f"Also breached 50-day Major Support ({support_50:.2f})")

        is_bearish_state = state in ["CONFIRMED_BREAKDOWN", "BREAKDOWN_CANDIDATE", "BREAKDOWN_RETEST", "APPROACHING_SUPPORT", "FAILED_BREAKDOWN"]
        directional_distance_pct = distance_to_sup_pct if is_bearish_state else distance_to_res_pct
        directional_atr_dist = atr_sup_dist if is_bearish_state else atr_res_dist

        return {
            "breakout_state": state,
            "breakout_score": bullish_score,
            "bullish_breakout_score": bullish_score,
            "bearish_breakdown_score": bearish_score,
            "breakout_level": round(float(resistance_20), 2),
            "breakdown_level": round(float(support_20), 2),
            "distance_pct": round(float(directional_distance_pct), 2),
            "atr_distance": round(float(directional_atr_dist), 2),
            "distance_to_resistance_pct": round(float(distance_to_res_pct), 2),
            "distance_to_support_pct": round(float(distance_to_sup_pct), 2),
            "volume_confirmed": volume_confirmed,
            "evidence": evidence
        }
