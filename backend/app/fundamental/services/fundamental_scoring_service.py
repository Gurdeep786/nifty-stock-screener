import numpy as np
from typing import Dict, Any, List, Optional, Tuple
from app.fundamental.models import FundamentalMetrics, FundamentalProfile, FundamentalScore
from datetime import date, datetime, timezone

DEFAULT_FUNDAMENTAL_WEIGHTS = {
    "growth": 0.20,
    "profitability": 0.20,
    "balance_sheet": 0.20,
    "cash_flow": 0.20,
    "efficiency": 0.10,
    "valuation": 0.10,
}


class FundamentalScoringService:
    """
    Computes normalized fundamental component scores (0-100), composite quality score,
    and fundamental risk scores with dynamic weight renormalisation when components are missing.
    Categorizes stocks into STRONG, GOOD, NEUTRAL, WEAK, VERY_WEAK, or INSUFFICIENT_DATA.
    """

    @classmethod
    def calculate_growth_score(cls, metrics: FundamentalMetrics) -> Optional[float]:
        """Scores revenue and profit expansion trajectory (0-100)."""
        rev_g = metrics.revenue_growth_yoy
        pat_g = metrics.net_profit_growth_yoy

        if rev_g is None and pat_g is None:
            return None

        score = 50.0  # Baseline
        if rev_g is not None:
            if rev_g >= 25.0: score += 25.0
            elif rev_g >= 15.0: score += 15.0
            elif rev_g >= 8.0: score += 8.0
            elif rev_g < -5.0: score -= 20.0
            elif rev_g < 0: score -= 10.0

        if pat_g is not None:
            if pat_g >= 25.0: score += 25.0
            elif pat_g >= 15.0: score += 15.0
            elif pat_g >= 8.0: score += 8.0
            elif pat_g < -15.0: score -= 25.0
            elif pat_g < 0: score -= 12.0

        return min(100.0, max(0.0, score))

    @classmethod
    def calculate_profitability_score(cls, metrics: FundamentalMetrics, is_bank: bool = False) -> Optional[float]:
        """Scores profit margins (0-100)."""
        opm = metrics.operating_margin
        npm = metrics.net_profit_margin

        if opm is None and npm is None:
            return None

        score = 50.0
        if not is_bank and opm is not None:
            if opm >= 22.0: score += 25.0
            elif opm >= 15.0: score += 15.0
            elif opm >= 10.0: score += 5.0
            elif opm < 5.0: score -= 20.0

        if npm is not None:
            if npm >= 18.0: score += 25.0
            elif npm >= 12.0: score += 15.0
            elif npm >= 6.0: score += 5.0
            elif npm < 3.0: score -= 20.0
            elif npm < 0: score -= 35.0

        return min(100.0, max(0.0, score))

    @classmethod
    def calculate_balance_sheet_score(cls, metrics: FundamentalMetrics, is_bank: bool = False) -> Optional[float]:
        """Scores solvency and liquidity strength (0-100)."""
        if is_bank:
            # For banks, capital adequacy / ROA substitutes for D/E
            roa = metrics.roa
            if roa is None:
                return None
            if roa >= 1.8: return 90.0
            if roa >= 1.2: return 75.0
            if roa >= 0.8: return 55.0
            return 35.0

        de = metrics.debt_to_equity
        cr = metrics.current_ratio

        if de is None and cr is None:
            return None

        score = 50.0
        if de is not None:
            if de <= 0.1: score += 30.0  # Virtually debt-free
            elif de <= 0.5: score += 20.0
            elif de <= 1.0: score += 10.0
            elif de > 2.0: score -= 30.0
            elif de > 1.5: score -= 15.0

        if cr is not None:
            if cr >= 1.8: score += 20.0
            elif cr >= 1.3: score += 10.0
            elif cr < 0.9: score -= 25.0
            elif cr < 1.1: score -= 10.0

        return min(100.0, max(0.0, score))

    @classmethod
    def calculate_cash_flow_score(cls, metrics: FundamentalMetrics) -> Optional[float]:
        """Scores cash generation and conversion quality (0-100)."""
        cfo = metrics.operating_cash_flow_crore
        fcf = metrics.free_cash_flow_crore
        conv = metrics.cash_conversion_ratio

        if cfo is None and fcf is None:
            return None

        score = 50.0
        if cfo is not None:
            if cfo > 0: score += 15.0
            else: score -= 30.0

        if fcf is not None:
            if fcf > 0: score += 15.0
            else: score -= 15.0

        if conv is not None:
            if conv >= 1.0: score += 20.0  # Quality earnings backed 100%+ by cash
            elif conv >= 0.7: score += 10.0
            elif conv < 0.4: score -= 20.0

        return min(100.0, max(0.0, score))

    @classmethod
    def calculate_efficiency_score(cls, metrics: FundamentalMetrics) -> Optional[float]:
        """Scores capital efficiency ROE & ROCE (0-100)."""
        roe = metrics.roe
        roce = metrics.roce

        if roe is None and roce is None:
            return None

        score = 50.0
        primary = roe if roe is not None else roce
        if primary is not None:
            if primary >= 22.0: score += 35.0
            elif primary >= 15.0: score += 20.0
            elif primary >= 10.0: score += 5.0
            elif primary < 5.0: score -= 20.0
            elif primary < 0: score -= 35.0

        if roce is not None and roce >= 18.0:
            score += 15.0

        return min(100.0, max(0.0, score))

    @classmethod
    def calculate_valuation_score(cls, metrics: FundamentalMetrics) -> Optional[float]:
        """Scores reasonable valuation relative to fundamental capacity (0-100)."""
        pe = metrics.pe_ratio
        pb = metrics.pb_ratio
        ev_ebitda = metrics.ev_to_ebitda

        if pe is None and pb is None and ev_ebitda is None:
            return None

        score = 50.0
        if pe is not None and pe > 0:
            if pe <= 15.0: score += 30.0
            elif pe <= 25.0: score += 15.0
            elif pe <= 35.0: score += 5.0
            elif pe > 65.0: score -= 25.0
            elif pe > 45.0: score -= 10.0

        if pb is not None and pb > 0:
            if pb <= 2.0: score += 10.0
            elif pb > 8.0: score -= 10.0

        if ev_ebitda is not None and ev_ebitda > 0:
            if ev_ebitda <= 10.0: score += 10.0
            elif ev_ebitda > 25.0: score -= 10.0

        return min(100.0, max(0.0, score))

    @classmethod
    def evaluate_fundamental_score(
        cls,
        metrics: FundamentalMetrics,
        profile: Optional[FundamentalProfile] = None,
        custom_weights: Optional[Dict[str, float]] = None
    ) -> FundamentalScore:
        is_bank = False
        if profile and profile.sector and ("financial" in profile.sector.lower() or "bank" in (profile.industry or "").lower()):
            is_bank = True

        weights = custom_weights or DEFAULT_FUNDAMENTAL_WEIGHTS

        s_growth = cls.calculate_growth_score(metrics)
        s_profit = cls.calculate_profitability_score(metrics, is_bank=is_bank)
        s_bs = cls.calculate_balance_sheet_score(metrics, is_bank=is_bank)
        s_cf = cls.calculate_cash_flow_score(metrics)
        s_eff = cls.calculate_efficiency_score(metrics)
        s_val = cls.calculate_valuation_score(metrics)

        # Dynamic renormalisation
        components = {
            "growth": s_growth,
            "profitability": s_profit,
            "balance_sheet": s_bs,
            "cash_flow": s_cf,
            "efficiency": s_eff,
            "valuation": s_val,
        }

        active_weights = {}
        for k, v in components.items():
            if v is not None and not np.isnan(v) and not np.isinf(v):
                active_weights[k] = weights.get(k, 0.0)

        total_weight = sum(active_weights.values())
        if total_weight > 0:
            comp_score = sum((active_weights[k] / total_weight) * components[k] for k in active_weights)
        else:
            comp_score = 0.0

        # Confidence calculation based on metrics completeness
        confidence = (len(active_weights) / len(components)) * 100.0

        # Fundamental Risk Calculation (0-100, higher = higher risk)
        risk = 25.0  # Base business risk
        if s_bs is not None and s_bs < 40.0: risk += 25.0
        if s_cf is not None and s_cf < 40.0: risk += 20.0
        if s_profit is not None and s_profit < 40.0: risk += 15.0
        if s_val is not None and s_val < 35.0: risk += 15.0

        # Strengths & Weaknesses
        strengths: List[str] = []
        weaknesses: List[str] = []

        if s_growth and s_growth >= 70.0: strengths.append("Robust Topline/Bottomline Growth")
        elif s_growth and s_growth < 40.0: weaknesses.append("Sluggish or Negative Growth")

        if s_eff and s_eff >= 70.0: strengths.append(f"Superior Capital Return (ROE={metrics.roe or 0:.1f}%)")
        elif s_eff and s_eff < 40.0: weaknesses.append("Sub-par Return on Capital")

        if s_bs and s_bs >= 75.0: strengths.append("Conservative Balance Sheet / Low Debt")
        elif s_bs and s_bs < 40.0: weaknesses.append("Strained Solvency or High Leverage")

        if s_cf and s_cf >= 75.0: strengths.append("Strong Operating & Free Cash Flow Generation")
        elif s_cf and s_cf < 40.0: weaknesses.append("Weak Cash Conversion / Cash Burn")

        # Category Assignment
        if confidence < 40.0:
            category = "INSUFFICIENT_DATA"
        elif comp_score >= 75.0:
            category = "STRONG"
        elif comp_score >= 60.0:
            category = "GOOD"
        elif comp_score >= 45.0:
            category = "NEUTRAL"
        elif comp_score >= 30.0:
            category = "WEAK"
        else:
            category = "VERY_WEAK"

        explanation = {
            "summary": f"{metrics.symbol} achieves a Fundamental Score of {comp_score:.1f}/100 ({category}). Data Confidence: {confidence:.0f}%.",
            "growth_score": s_growth,
            "profitability_score": s_profit,
            "balance_sheet_score": s_bs,
            "cash_flow_score": s_cf,
            "efficiency_score": s_eff,
            "valuation_score": s_val,
        }

        return FundamentalScore(
            symbol=metrics.symbol,
            score_date=metrics.statement_date or date.today(),
            growth_score=round(s_growth, 2) if s_growth else None,
            profitability_score=round(s_profit, 2) if s_profit else None,
            balance_sheet_score=round(s_bs, 2) if s_bs else None,
            cash_flow_score=round(s_cf, 2) if s_cf else None,
            efficiency_score=round(s_eff, 2) if s_eff else None,
            valuation_score=round(s_val, 2) if s_val else None,
            dividend_score=None,
            fundamental_score=round(float(comp_score), 2),
            fundamental_risk_score=round(float(min(100.0, max(5.0, risk))), 2),
            data_confidence_score=round(float(confidence), 2),
            category=category,
            strengths=strengths,
            weaknesses=weaknesses,
            red_flags=[],
            active_weights=active_weights,
            detailed_explanation=explanation,
            calculated_at=datetime.now(timezone.utc)
        )

