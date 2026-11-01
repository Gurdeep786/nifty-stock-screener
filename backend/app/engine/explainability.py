from typing import Dict, Any, List, Optional
import numpy as np


class ExplainabilityEngine:
    """
    Constructs clear, quantitative explanation trees for every stock selection and rejection.
    Handles unavailable metrics cleanly by displaying 'N/A' without fabricating defaults.
    Supports both Bullish and Bearish directional research trees.
    """

    @staticmethod
    def generate_selection_explanation(
        symbol: str,
        opportunity_score: float,
        risk_score: float,
        trend_state: str,
        breakout_state: str,
        rvol_20: Optional[float],
        turnover_cr: Optional[float],
        rsi_14: Optional[float],
        adx_14: Optional[float],
        pv_pattern: Optional[str],
        trend_evidence: List[str],
        breakout_evidence: List[str],
        direction: str = "BULLISH"
    ) -> Dict[str, Any]:
        positives: List[str] = []
        cautions: List[str] = []

        has_adx = adx_14 is not None and not np.isnan(adx_14)
        has_rsi = rsi_14 is not None and not np.isnan(rsi_14)
        has_rvol = rvol_20 is not None and not np.isnan(rvol_20)
        has_turnover = turnover_cr is not None and not np.isnan(turnover_cr)

        rvol_str = f"{rvol_20:.2f}x" if has_rvol else "N/A"
        turnover_str = f"₹{turnover_cr:.1f} Cr" if has_turnover else "N/A"
        rsi_str = f"{rsi_14:.1f}" if has_rsi else "N/A"
        adx_str = f"{adx_14:.1f}" if has_adx else "N/A"

        is_bearish = direction.upper() == "BEARISH"

        if not is_bearish:
            # Bullish Drivers
            if "BULLISH" in trend_state:
                adx_part = f" with ADX={adx_str}" if has_adx else ""
                positives.append(f"Trend Architecture: {trend_state.replace('_', ' ').title()} alignment{adx_part}")
            if "BREAKOUT" in breakout_state:
                positives.append(f"Structural Level: {breakout_state.replace('_', ' ').title()}")
            if has_rvol and rvol_20 >= 1.5:
                positives.append(f"Volume Expansion: Trading at {rvol_str} its 20-day historical baseline")
            if has_rsi and 55.0 <= rsi_14 <= 72.0:
                positives.append(f"Momentum Sweet-Spot: RSI(14) is {rsi_str}, indicating healthy expansion without exhaustion")
            if has_turnover and turnover_cr >= 25.0:
                positives.append(f"Institutional Capacity: {turnover_str} 20-day daily turnover ensures minimal slippage")

            # Bullish Cautions
            if risk_score > 60.0:
                cautions.append("High Risk Score: Distance from EMA20 or historical volatility is elevated")
            if has_rsi and rsi_14 > 75.0:
                cautions.append(f"Overbought Warning: RSI is {rsi_str}; possible near-term consolidation")
            if has_rvol and rvol_20 < 1.0:
                cautions.append("Light Participation: RVOL is below 1.0x baseline")
            if has_turnover and turnover_cr < 5.0:
                cautions.append(f"Liquidity Warning: Daily turnover is moderate-to-low ({turnover_str}); size positions conservatively")
        else:
            # Bearish Drivers
            if "BEARISH" in trend_state:
                adx_part = f" with ADX={adx_str}" if has_adx else ""
                positives.append(f"Bearish Trend Alignment: {trend_state.replace('_', ' ').title()}{adx_part}")
            if "BREAKDOWN" in breakout_state:
                positives.append(f"Structural Support Breakdown: {breakout_state.replace('_', ' ').title()}")
            if has_rvol and rvol_20 >= 1.5:
                positives.append(f"Elevated Selling Volume: Trading at {rvol_str} baseline indicating active liquidation")
            if has_rsi and 30.0 <= rsi_14 <= 45.0:
                positives.append(f"Bearish Momentum Sweet-Spot: RSI(14) is {rsi_str}, confirming downward expansion")
            if has_turnover and turnover_cr >= 25.0:
                positives.append(f"Institutional Capacity: {turnover_str} 20-day daily turnover facilitates clean execution")

            # Bearish Cautions
            if risk_score > 60.0:
                cautions.append("High Risk Score: Downward extension is severe; bounce / short-squeeze risk")
            if has_rsi and rsi_14 < 25.0:
                cautions.append(f"Oversold Warning: RSI is {rsi_str}; vulnerable to mean-reversion snapback")
            if has_rvol and rvol_20 < 1.0:
                cautions.append("Light Selling Participation: Breakdown lacks heavy institutional volume")

        summary = (
            f"{symbol} scored {opportunity_score:.1f}/100 {direction.title()} Opportunity with {risk_score:.1f}/100 Risk. "
            f"Key technical drivers: {trend_state} trend with {breakout_state} status and {rvol_str} relative volume."
        )

        return {
            "summary": summary,
            "opportunity_score": opportunity_score,
            "risk_score": risk_score,
            "direction": direction.upper(),
            "positive_factors": positives,
            "caution_factors": cautions,
            "technical_evidence": trend_evidence + breakout_evidence,
            "intraday_disclosure": "Screened on completed daily OHLCV session. Not a real-time intraday tick execution recommendation."
        }

