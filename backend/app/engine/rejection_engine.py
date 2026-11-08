import numpy as np
import math
from typing import Tuple, List, Optional
from datetime import date, timedelta
from app.engine.liquidity_engine import CRORE_INR


class RejectionEngine:
    """
    Evaluates strict screening disqualification criteria and assigns explicit rejection codes.
    Never silences or hides rejected stocks.
    """

    @classmethod
    def evaluate_eligibility(
        cls,
        total_sessions: int,
        latest_date: date,
        avg_turnover_20d: Optional[float],
        quality_status: str,
        atr_pct: Optional[float],
        is_active: bool,
        status: str,
        min_turnover_cr: float = 1.0,
        max_acceptable_atr_pct: float = 10.0,
        reference_date: Optional[date] = None,
        max_stale_days: int = 7,
        is_aligned: bool = True,
        missing_critical_indicators: Optional[List[str]] = None
    ) -> Tuple[bool, Optional[str], float]:
        """
        Returns:
            is_eligible (bool): True if passes all criteria
            rejection_reason (str): Explicit explanation if rejected
            confidence_score (float): 0-100 data quality score
        """
        confidence = 100.0

        if not is_active or status in ["SUSPENDED", "DELISTED"]:
            return False, f"Stock is {status} from active exchange trading", 0.0

        if total_sessions < 30:
            return False, f"Inadequate trading history ({total_sessions} sessions < 30 minimum required)", 30.0
        elif total_sessions < 60:
            confidence -= 20.0  # Partial confidence penalty

        if not is_aligned:
            return False, "Market data temporal mismatch: Latest price session date does not match technical indicator date", 0.0

        if missing_critical_indicators and len(missing_critical_indicators) > 0:
            return False, f"Missing critical technical indicators required for strategy: {', '.join(missing_critical_indicators)}", 30.0

        if quality_status == "OHLC_INVALID":
            return False, "Corrupt or geometrically invalid OHLC data encountered", 0.0

        if quality_status == "ZERO_VOLUME":
            return False, "Zero trading volume recorded in latest session", 20.0

        # Check for stale market data against reference scan date
        if reference_date and latest_date:
            diff_days = (reference_date - latest_date).days
            if diff_days > max_stale_days:
                return False, f"Stale market data: Latest available session ({latest_date}) is {diff_days} days behind reference date ({reference_date})", 30.0

        # Evaluate turnover (genuine 20-day average):
        min_turnover_inr = min_turnover_cr * CRORE_INR
        has_turnover = avg_turnover_20d is not None and not np.isnan(avg_turnover_20d) and not np.isinf(avg_turnover_20d)
        if not has_turnover:
            return False, "Inadequate liquidity baseline: 20-day average daily turnover is unavailable or warming up", 40.0
        elif avg_turnover_20d < min_turnover_inr:
            turnover_cr = avg_turnover_20d / CRORE_INR
            return False, f"Extremely low liquidity: ₹{turnover_cr:.2f} Cr avg daily turnover below ₹{min_turnover_cr:.1f} Cr threshold", 50.0

        if atr_pct is not None and atr_pct > max_acceptable_atr_pct:
            return False, f"Extreme volatility: Daily ATR is {atr_pct:.1f}% (> {max_acceptable_atr_pct}% max threshold)", 60.0

        return True, None, round(confidence, 1)

