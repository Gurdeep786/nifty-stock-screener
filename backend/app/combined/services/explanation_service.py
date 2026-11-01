import hashlib
import json
from typing import Dict, Any, List, Optional


class AIResearchExplanationService:
    """
    Generates auditable, structured research explanations grounded purely in verified database evidence.
    Formulates definitive invalidation hypotheses to assist disciplined portfolio decision-making.
    """

    @classmethod
    def generate_explanation(
        cls,
        symbol: str,
        company_name: str,
        sector: Optional[str],
        classification: str,
        combined_score: Optional[float],
        risk_evaluation: Dict[str, Any],
        confidence_evaluation: Dict[str, Any],
        scoring_evaluation: Dict[str, Any],
        tech_data: Optional[Dict[str, Any]],
        fund_data: Optional[Dict[str, Any]],
        news_data: Optional[Dict[str, Any]],
        own_data: Optional[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Constructs comprehensive explainability narrative, factor summaries, and invalidation criteria.
        """
        risk_score = risk_evaluation.get("risk_score", 50.0)
        risk_cat = risk_evaluation.get("risk_category", "MODERATE")
        conf_cat = confidence_evaluation.get("confidence_category", "MEDIUM")

        pos_factors = scoring_evaluation.get("positive_evidence", [])
        neg_factors = scoring_evaluation.get("negative_evidence", [])
        catalysts = scoring_evaluation.get("key_catalysts", [])
        warnings = scoring_evaluation.get("warning_signals", [])

        # Formulate Overall Synthesis Summary
        if classification == "INSUFFICIENT_EVIDENCE":
            summary = (
                f"{company_name or symbol} currently lacks sufficient verified historical or fundamental data "
                f"to formulate a high-confidence research thesis. Missing components: {', '.join(scoring_evaluation.get('missing_modules', []))}. "
                f"Analysis is suspended to avoid false positive or fabricated signals."
            )
        elif classification == "BULLISH":
            summary = (
                f"{company_name or symbol} demonstrates a strong Bullish thesis with a combined score of "
                f"{combined_score:.1f}/100 and {risk_cat.lower()} risk profile ({risk_score:.1f}/100). "
                f"The setup is driven by multi-pillar alignment across "
                f"{', '.join([k.capitalize() for k in scoring_evaluation.get('effective_weights', {}).keys()])}. "
                f"{pos_factors[0] if pos_factors else 'Positive momentum verified.'}"
            )
        elif classification == "BEARISH":
            summary = (
                f"{company_name or symbol} exhibits notable Bearish vulnerability with a combined score of "
                f"{combined_score:.1f}/100 and elevated risk ({risk_score:.1f}/100 - {risk_cat.replace('_', ' ')}). "
                f"Negative signals detected: {neg_factors[0] if neg_factors else 'Adverse trend or institutional distribution.'}"
            )
        else:
            summary = (
                f"{company_name or symbol} presents a Neutral / Mixed research profile with a balanced score of "
                f"{combined_score:.1f}/100. Opposing evidence across technical and fundamental vectors warrants patience "
                f"until directional clarity emerges."
            )

        # Invalidation Hypotheses: Concrete conditions that would invalidate the current thesis
        invalidation_conditions = []
        if classification == "BULLISH":
            invalidation_conditions.append("Price closes below the 50-day EMA or key swing support.")
            invalidation_conditions.append("Upcoming quarterly operating margin compresses by > 200 bps.")
            invalidation_conditions.append("Foreign institutional investors (FIIs) shift from net accumulation to selling (> 0.50 pp).")
            if own_data and float(own_data.get("promoter_pledged_pct", 0) or 0) > 0:
                invalidation_conditions.append("Any increase in promoter share encumbrance or pledged equity.")
        elif classification == "BEARISH":
            invalidation_conditions.append("Sustained high-volume price breakout above the 200-day moving average.")
            invalidation_conditions.append("Quarterly net profit turnaround exceeding market consensus expectations.")
            invalidation_conditions.append("Aggressive institutional accumulation (> 1.00 pp) reversing recent outflows.")
        else:
            invalidation_conditions.append("Confirmed breakout above 20-day high with RVOL > 1.5x.")
            invalidation_conditions.append("Breakdown below 52-week support on heavy turnover.")

        # Cryptographic Evidence Hash for Auditability
        audit_payload = {
            "symbol": symbol,
            "classification": classification,
            "combined_score": combined_score,
            "risk_score": risk_score,
            "effective_weights": scoring_evaluation.get("effective_weights"),
            "pos": pos_factors,
            "neg": neg_factors
        }
        evidence_hash = hashlib.sha256(json.dumps(audit_payload, sort_keys=True).encode("utf-8")).hexdigest()

        return {
            "ai_summary": summary,
            "ai_strengths": pos_factors,
            "ai_weaknesses": neg_factors,
            "invalidation_conditions": invalidation_conditions,
            "evidence_hash": evidence_hash
        }

