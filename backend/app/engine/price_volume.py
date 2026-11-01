from typing import Dict, Any, List, Optional
import numpy as np


class PriceVolumeAnalyzer:
    """
    Evaluates price-volume dynamics and generates analytical clues using cautious, objective terminology.
    Handles None, NaN, and unconfirmed volume baselines without fabricating defaults.
    """

    @classmethod
    def analyze_relationship(
        cls,
        pct_change: Optional[float],
        rvol_20: Optional[float],
        vol_percentile: Optional[float],
        atr_pct: Optional[float]
    ) -> Dict[str, Any]:
        clues: List[str] = []
        pattern = "NEUTRAL"

        if pct_change is None or np.isnan(pct_change) or np.isinf(pct_change):
            return {
                "pattern": "UNAVAILABLE",
                "clues": ["Price change unavailable for price-volume analysis."]
            }

        has_rvol = rvol_20 is not None and not np.isnan(rvol_20) and not np.isinf(rvol_20)
        has_vp = vol_percentile is not None and not np.isnan(vol_percentile) and not np.isinf(vol_percentile)

        if not has_rvol and not has_vp:
            return {
                "pattern": "UNCONFIRMED_VOLUME",
                "clues": ["Volume baseline unavailable to assess market participation."]
            }

        is_price_up = pct_change > 0.3
        is_price_down = pct_change < -0.3
        is_vol_high = (has_rvol and rvol_20 >= 1.5) or (has_vp and vol_percentile >= 80.0)
        if has_rvol and has_vp:
            is_vol_low = (rvol_20 < 0.8) and (vol_percentile < 40.0)
        elif has_rvol:
            is_vol_low = rvol_20 < 0.8
        else:
            is_vol_low = vol_percentile < 30.0

        if is_price_up and is_vol_high:
            pattern = "RISING_PRICE_RISING_VOL"
            clues.append("Constructive Price Action: Price advanced accompanied by above-average trading participation.")
        elif is_price_up and is_vol_low:
            pattern = "RISING_PRICE_FALLING_VOL"
            clues.append("Low-Volume Advance: Price advanced on below-average volume; momentum lacks widespread confirmation.")
        elif is_price_down and is_vol_high:
            pattern = "FALLING_PRICE_RISING_VOL"
            clues.append("Distribution Clue: Downward price pressure accompanied by elevated volume.")
        elif is_price_down and is_vol_low:
            pattern = "FALLING_PRICE_FALLING_VOL"
            clues.append("Absorption Clue: Downward drift on light volume; absence of aggressive supply.")

        # Check for volume spike without price movement (churn / battle at level)
        if abs(pct_change) < 0.5 and is_vol_high:
            if pattern == "NEUTRAL":
                pattern = "VOLUME_CHURN"
            clues.append("Volume Churn: Unusually heavy volume executed with narrow net price movement.")

        # Check for large price move on thin volume (air pocket)
        has_atr = atr_pct is not None and not np.isnan(atr_pct) and atr_pct > 0
        if has_atr and is_vol_low and abs(pct_change) > (2.0 * atr_pct):
            clues.append("Volatile Air Pocket: Wide percentage movement achieved on thin participation.")

        return {
            "pattern": pattern,
            "clues": clues
        }

