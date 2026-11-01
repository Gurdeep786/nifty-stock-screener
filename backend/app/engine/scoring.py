import numpy as np
from typing import Dict, Any, Optional
from app.engine.liquidity_engine import CRORE_INR


DEFAULT_SWING_WEIGHTS = {
    "trend": 0.25,
    "momentum": 0.20,
    "volume": 0.15,
    "liquidity": 0.15,
    "breakout": 0.15,
    "volatility_suitability": 0.10
}


class TechnicalScoringEngine:
    """
    Computes normalized component scores (0-100), opportunity composite scores,
    and independent risk scores with dynamic weight renormalisation when components are missing.
    Supports both Bullish and Bearish directional scoring architectures.
    """

    @staticmethod
    def calculate_momentum_score(
        rsi_14: Optional[float],
        macd_hist: Optional[float],
        roc_10: Optional[float],
        direction: str = "BULLISH"
    ) -> Optional[float]:
        """
        Scales RSI, MACD histogram, and ROC into 0-100 score without rewarding missing data.
        Returns None when all momentum inputs are unavailable.
        """
        has_rsi = rsi_14 is not None and not np.isnan(rsi_14) and not np.isinf(rsi_14)
        has_macd = macd_hist is not None and not np.isnan(macd_hist) and not np.isinf(macd_hist)
        has_roc = roc_10 is not None and not np.isnan(roc_10) and not np.isinf(roc_10)

        if not (has_rsi or has_macd or has_roc):
            return None

        total_available_weight = 0.0
        score_sum = 0.0
        is_bearish = direction.upper() == "BEARISH"

        if has_rsi:
            total_available_weight += 40.0
            if not is_bearish:
                # Bullish RSI sweet spot
                if 55.0 <= rsi_14 <= 70.0:
                    score_sum += 40.0
                elif 50.0 <= rsi_14 < 55.0:
                    score_sum += 30.0
                elif 70.0 < rsi_14 <= 80.0:
                    score_sum += 25.0
                elif rsi_14 > 80.0:
                    score_sum += 15.0
                elif 40.0 <= rsi_14 < 50.0:
                    score_sum += 20.0
                else:
                    score_sum += 10.0
            else:
                # Bearish RSI sweet spot (bearish momentum expansion)
                if 30.0 <= rsi_14 <= 45.0:
                    score_sum += 40.0
                elif 45.0 < rsi_14 <= 50.0:
                    score_sum += 30.0
                elif 20.0 <= rsi_14 < 30.0:
                    score_sum += 25.0
                elif rsi_14 < 20.0:
                    score_sum += 15.0  # Extreme oversold; bounce risk
                elif 50.0 < rsi_14 <= 60.0:
                    score_sum += 20.0
                else:
                    score_sum += 10.0

        if has_macd:
            total_available_weight += 30.0
            if not is_bearish:
                score_sum += 30.0 if macd_hist > 0 else 10.0
            else:
                score_sum += 30.0 if macd_hist < 0 else 10.0

        if has_roc:
            total_available_weight += 30.0
            if not is_bearish:
                score_sum += 30.0 if roc_10 > 0 else 10.0
            else:
                score_sum += 30.0 if roc_10 < 0 else 10.0

        if total_available_weight > 0:
            return round((score_sum / total_available_weight) * 100.0, 2)
        return None

    @staticmethod
    def calculate_volume_score(
        rvol_20: Optional[float],
        vol_percentile: Optional[float],
        vol_accel: Optional[float],
        is_expansion: bool,
        direction: str = "BULLISH"
    ) -> Optional[float]:
        """
        Computes volume conviction score from 0 to 100.
        Returns None when no volume baseline metrics exist.
        """
        has_rvol = rvol_20 is not None and not np.isnan(rvol_20) and not np.isinf(rvol_20)
        has_vp = vol_percentile is not None and not np.isnan(vol_percentile) and not np.isinf(vol_percentile)

        if not has_rvol and not has_vp:
            return None

        score = 50.0
        if has_rvol:
            if rvol_20 >= 3.0:
                score += 35.0
            elif rvol_20 >= 2.0:
                score += 25.0
            elif rvol_20 >= 1.5:
                score += 15.0
            elif rvol_20 < 0.7:
                score -= 20.0

        if is_expansion:
            score += 15.0

        # Meaningfully incorporate volume acceleration (short-term vs medium-term baseline)
        has_accel = vol_accel is not None and not np.isnan(vol_accel) and not np.isinf(vol_accel)
        if has_accel:
            if vol_accel >= 1.3:
                score += 10.0  # Strong short-term volume acceleration (vol_sma_5 >= 1.3x vol_sma_20)
            elif vol_accel <= 0.7:
                score -= 10.0  # Noticeable volume tapering / deceleration

        if has_vp and vol_percentile >= 80.0:
            score += 10.0

        return min(100.0, max(0.0, score))

    @staticmethod
    def calculate_liquidity_score(avg_turnover_inr: Optional[float]) -> Optional[float]:
        """Scores liquidity capacity from 0 to 100. Returns None if turnover is unavailable."""
        if avg_turnover_inr is None or np.isnan(avg_turnover_inr) or np.isinf(avg_turnover_inr):
            return None
        cr = avg_turnover_inr / CRORE_INR
        if cr >= 100.0:
            return 100.0
        if cr >= 50.0:
            return 85.0
        if cr >= 25.0:
            return 75.0
        if cr >= 10.0:
            return 60.0
        if cr >= 5.0:
            return 50.0
        if cr >= 1.0:
            return 35.0
        return 10.0

    @staticmethod
    def calculate_volatility_suitability(atr_pct: Optional[float]) -> Optional[float]:
        """Optimal swing ATR is 1.5% to 4.0%. Returns None if ATR is unavailable."""
        if atr_pct is None or np.isnan(atr_pct) or np.isinf(atr_pct):
            return None
        if 1.5 <= atr_pct <= 3.5:
            return 100.0
        if 1.0 <= atr_pct < 1.5 or 3.5 < atr_pct <= 5.0:
            return 75.0
        if 0.5 <= atr_pct < 1.0 or 5.0 < atr_pct <= 7.0:
            return 50.0
        return 20.0

    @staticmethod
    def calculate_risk_score(
        dist_ema20_atr: Optional[float],
        atr_pct: Optional[float],
        rvol_20: Optional[float],
        liquidity_score: Optional[float],
        is_failed_breakout: bool,
        direction: str = "BULLISH"
    ) -> float:
        """
        Calculates independent risk score (0-100). Higher score = Higher danger/risk.
        """
        risk = 25.0  # Base market risk
        is_bearish = direction.upper() == "BEARISH"

        if dist_ema20_atr is not None and not np.isnan(dist_ema20_atr):
            if not is_bearish:
                # Bullish: danger when overextended above EMA 20
                if dist_ema20_atr > 3.0:
                    risk += 35.0
                elif dist_ema20_atr > 2.0:
                    risk += 20.0
                elif dist_ema20_atr < -2.5:
                    risk += 25.0  # Severe falling knife risk
            else:
                # Bearish: danger when overextended below EMA 20 (bounce / snapback risk)
                if dist_ema20_atr < -3.0:
                    risk += 35.0
                elif dist_ema20_atr < -2.0:
                    risk += 20.0
                elif dist_ema20_atr > 2.5:
                    risk += 25.0  # Attempting to short a stock in runaway uptrend

        # High volatility risk
        if atr_pct is not None and not np.isnan(atr_pct) and atr_pct > 5.0:
            risk += 20.0

        # Low liquidity risk
        if liquidity_score is not None and liquidity_score < 40.0:
            risk += 20.0

        # RVOL divergence and volume exhaustion risk
        has_rvol = rvol_20 is not None and not np.isnan(rvol_20) and not np.isinf(rvol_20)
        if has_rvol:
            # Low volume on a breakout or breakdown indicates absence of institutional commitment
            if rvol_20 < 0.6:
                risk += 15.0
            # Climax volume (>= 5.0x) accompanied by significant overextension signals exhaustion risk
            elif rvol_20 >= 5.0 and dist_ema20_atr is not None and abs(dist_ema20_atr) > 2.0:
                risk += 15.0

        # Failed structure risk (failed breakout for bullish; failed breakdown for bearish)
        if is_failed_breakout:
            risk += 30.0

        return min(100.0, max(5.0, risk))

    @classmethod
    def compute_all_scores(
        cls,
        trend_score: Optional[float] = None,
        rsi_14: Optional[float] = None,
        macd_hist: Optional[float] = None,
        roc_10: Optional[float] = None,
        rvol_20: Optional[float] = None,
        vol_percentile: Optional[float] = None,
        vol_accel: Optional[float] = None,
        is_bullish_expansion: bool = False,
        avg_turnover_inr: Optional[float] = None,
        breakout_score: Optional[float] = None,
        atr_pct: Optional[float] = None,
        dist_ema20_atr: Optional[float] = None,
        is_failed_breakout: bool = False,
        direction: str = "BULLISH",
        custom_weights: Optional[Dict[str, float]] = None
    ) -> Dict[str, Any]:
        weights = custom_weights or DEFAULT_SWING_WEIGHTS

        s_mom = cls.calculate_momentum_score(rsi_14, macd_hist, roc_10, direction=direction)
        s_vol = cls.calculate_volume_score(rvol_20, vol_percentile, vol_accel, is_bullish_expansion, direction=direction)
        s_liq = cls.calculate_liquidity_score(avg_turnover_inr)
        s_volat = cls.calculate_volatility_suitability(atr_pct)
        risk = cls.calculate_risk_score(dist_ema20_atr, atr_pct, rvol_20, s_liq, is_failed_breakout, direction=direction)

        # Map components and dynamically renormalise weights for available metrics
        scores_map = {
            "trend": trend_score,
            "momentum": s_mom,
            "volume": s_vol,
            "liquidity": s_liq,
            "breakout": breakout_score,
            "volatility_suitability": s_volat
        }

        available_weights = {}
        for key, sc in scores_map.items():
            if sc is not None and not np.isnan(sc) and not np.isinf(sc):
                available_weights[key] = weights.get(key, 0.0)

        total_weight = sum(available_weights.values())
        if total_weight > 0:
            opp_score = sum((available_weights[k] / total_weight) * scores_map[k] for k in available_weights)
        else:
            opp_score = 0.0

        return {
            "trend_score": round(float(trend_score), 2) if trend_score is not None and not np.isnan(trend_score) else None,
            "momentum_score": round(float(s_mom), 2) if s_mom is not None else None,
            "volume_score": round(float(s_vol), 2) if s_vol is not None else None,
            "liquidity_score": round(float(s_liq), 2) if s_liq is not None else None,
            "breakout_score": round(float(breakout_score), 2) if breakout_score is not None and not np.isnan(breakout_score) else None,
            "volatility_suitability_score": round(float(s_volat), 2) if s_volat is not None else None,
            "technical_opportunity_score": round(float(opp_score), 2),
            "risk_score": round(float(risk), 2),
            "active_weights": available_weights
        }

