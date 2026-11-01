from typing import Dict, Any, List, Optional, Tuple
from app.combined.models import CombinedScoringConfiguration
from app.combined.services.correlation_service import CorrelationDampeningService


class CombinedScoringService:
    """
    Unified scoring framework combining Technical, Fundamental, News, and Ownership dimensions.
    Enforces dynamic non-silent weight renormalisation, correlation dampening, and multi-category filtering.
    """

    @classmethod
    def compute_combined_evaluation(
        cls,
        symbol: str,
        company_name: str,
        sector: Optional[str],
        config: CombinedScoringConfiguration,
        tech_data: Optional[Dict[str, Any]],
        fund_data: Optional[Dict[str, Any]],
        news_data: Optional[Dict[str, Any]],
        own_data: Optional[Dict[str, Any]],
        sector_data: Optional[Dict[str, Any]],
        risk_evaluation: Dict[str, Any],
        confidence_evaluation: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Executes unified scoring, dynamic weight renormalisation, and multi-category matching.
        """
        active_weights = {
            "technical": float(config.technical_weight),
            "fundamental": float(config.fundamental_weight),
            "news": float(config.news_weight),
            "ownership": float(config.ownership_weight),
            "sector": float(config.sector_weight)
        }

        # 1. Identify Valid Research Dimensions
        valid_dimensions = {}
        missing_modules = []

        if tech_data and tech_data.get("available") and tech_data.get("technical_opportunity_score") is not None:
            valid_dimensions["technical"] = float(tech_data["technical_opportunity_score"])
        else:
            missing_modules.append("TECHNICAL_ANALYSIS")

        if fund_data and fund_data.get("available") and fund_data.get("fundamental_score") is not None:
            valid_dimensions["fundamental"] = float(fund_data["fundamental_score"])
        else:
            missing_modules.append("FUNDAMENTAL_ANALYSIS")

        if news_data and news_data.get("available") and news_data.get("news_impact_score") is not None:
            valid_dimensions["news"] = float(news_data["news_impact_score"])
        else:
            missing_modules.append("NEWS_INTELLIGENCE")

        if own_data and own_data.get("available") and own_data.get("ownership_score") is not None:
            valid_dimensions["ownership"] = float(own_data["ownership_score"])
        else:
            missing_modules.append("OWNERSHIP_FLOW")

        # Sector Analysis is explicitly deferred in Part 6
        if sector_data and sector_data.get("is_available") and sector_data.get("sector_score") is not None:
            valid_dimensions["sector"] = float(sector_data["sector_score"])
        else:
            missing_modules.append("SECTOR_ANALYSIS")

        valid_count = len([d for d in valid_dimensions.keys() if d != "sector"])
        confidence_score = float(confidence_evaluation.get("confidence_score", 0.0))
        risk_score = float(risk_evaluation.get("risk_score", 50.0))

        min_valid_required = int(getattr(config, "min_valid_modules_required", 2) or 2)
        min_conf_thresh = float(getattr(config, "min_confidence_threshold", 40.0) or 40.0)

        # 2. Check Minimum Evidence Requirements
        # Minimum valid active modules must be met and confidence cannot be below threshold
        if valid_count < min_valid_required or confidence_score < min_conf_thresh:
            return {
                "combined_score": None,
                "classification": "INSUFFICIENT_EVIDENCE",
                "matrix_category": "INSUFFICIENT_DATA",
                "is_eligible": False,
                "ineligibility_reason": f"Only {valid_count} active modules available (min required: {min_valid_required}) or confidence ({confidence_score:.1f}%) below threshold ({min_conf_thresh:.1f}%).",
                "active_weights": active_weights,
                "effective_weights": {},
                "missing_modules": missing_modules,
                "correlation_penalty": 0.0,
                "correlation_notes": [],
                "matched_categories": ["INSUFFICIENT_DATA"],
                "positive_evidence": [],
                "negative_evidence": ["Insufficient verified evidence to compute combined opportunity score."],
                "key_catalysts": [],
                "warning_signals": ["Data completeness threshold not satisfied."]
            }

        # 3. Dynamic Weight Renormalisation
        # Calculate sum of configured weights for VALID dimensions only
        valid_weight_sum = sum(active_weights[dim] for dim in valid_dimensions.keys())
        if valid_weight_sum <= 0:
            effective_weights = {}
            raw_combined_score = 50.0
        else:
            effective_weights = {
                dim: round(active_weights[dim] / valid_weight_sum, 4)
                for dim in valid_dimensions.keys()
            }
            raw_combined_score = sum(
                effective_weights[dim] * valid_dimensions[dim]
                for dim in valid_dimensions.keys()
            )

        # 4. Correlation & Collinear Evidence Dampening
        corr_penalty, corr_notes = CorrelationDampeningService.evaluate_collinear_signals(
            tech_data=tech_data,
            fund_data=fund_data,
            news_data=news_data,
            own_data=own_data
        )

        final_combined_score = round(max(0.0, min(100.0, raw_combined_score - corr_penalty)), 2)

        # 5. Compile Positive & Negative Evidence, Catalysts, and Warning Signals
        pos_evidence, neg_evidence, catalysts, warnings = cls._compile_evidence(
            tech_data, fund_data, news_data, own_data, risk_evaluation
        )

        # 6. Intelligent Multi-Category Matching (Section 9)
        matched_categories = []

        is_bullish = False
        is_bearish = False

        bullish_thresh = float(getattr(config, "bullish_threshold", 65.0) or 65.0)
        bearish_thresh = float(getattr(config, "bearish_threshold", 40.0) or 40.0)

        # Category: BULLISH_OPPORTUNITY
        if final_combined_score >= bullish_thresh and risk_score < 60.0 and len(pos_evidence) >= 2:
            matched_categories.append("BULLISH_OPPORTUNITY")
            is_bullish = True

        # Category: BEARISH_OPPORTUNITY
        if (final_combined_score <= bearish_thresh or risk_score >= 70.0) and len(neg_evidence) >= 2:
            matched_categories.append("BEARISH_OPPORTUNITY")
            is_bearish = True

        # Category: STRONG_FUNDAMENTALS
        if fund_data and fund_data.get("fundamental_score", 0) >= 70.0:
            matched_categories.append("STRONG_FUNDAMENTAL_STOCKS")

        # Category: TECHNICAL_BREAKOUT
        if tech_data and (tech_data.get("is_breakout") or tech_data.get("breakout_score", 0) >= 70.0):
            matched_categories.append("TECHNICAL_BREAKOUT_OPPORTUNITY")

        # Category: INSTITUTIONAL_ACCUMULATION
        if own_data and (own_data.get("fii_change_pp", 0) > 0.4 or own_data.get("consecutive_fii_accumulation_quarters", 0) >= 2):
            matched_categories.append("INSTITUTIONAL_ACCUMULATION")

        # Category: INSTITUTIONAL_DISTRIBUTION
        if own_data and (own_data.get("fii_change_pp", 0) < -0.4 or own_data.get("foreign_flow_category") == "FOREIGN_DISTRIBUTION"):
            matched_categories.append("INSTITUTIONAL_DISTRIBUTION")

        # Category: NEWS_DRIVEN_OPPORTUNITY
        if news_data and news_data.get("news_impact_score", 0) >= 65.0 and news_data.get("sentiment") in ["POSITIVE", "VERY_POSITIVE"]:
            matched_categories.append("NEWS_DRIVEN_OPPORTUNITY")

        # Category: HIGH_RISK_STOCKS
        if risk_score >= 65.0 or (own_data and own_data.get("promoter_pledged_pct", 0) >= 20.0):
            matched_categories.append("HIGH_RISK_STOCKS")

        if not matched_categories:
            matched_categories.append("NEUTRAL_RESEARCH_PROFILE")

        # Classification
        if is_bullish:
            classification = "BULLISH"
            matrix_category = "QUAD_FACTOR_BULLISH_CONVERGENCE" if valid_count >= 3 else "MULTI_DIMENSIONAL_BULLISH"
        elif is_bearish:
            classification = "BEARISH"
            matrix_category = "HIGH_RISK_DISTRIBUTION_TRAP" if "HIGH_RISK_STOCKS" in matched_categories else "BEARISH_DIVERGENCE"
        else:
            classification = "NEUTRAL"
            matrix_category = "BALANCED_EVIDENCE"

        return {
            "combined_score": final_combined_score,
            "raw_combined_score": round(raw_combined_score, 2),
            "classification": classification,
            "matrix_category": matrix_category,
            "is_eligible": True,
            "ineligibility_reason": None,
            "active_weights": active_weights,
            "effective_weights": effective_weights,
            "missing_modules": missing_modules,
            "correlation_penalty": corr_penalty,
            "correlation_notes": corr_notes,
            "matched_categories": matched_categories,
            "positive_evidence": pos_evidence,
            "negative_evidence": neg_evidence,
            "key_catalysts": catalysts,
            "warning_signals": warnings
        }

    @classmethod
    def _compile_evidence(
        cls,
        tech: Optional[Dict[str, Any]],
        fund: Optional[Dict[str, Any]],
        news: Optional[Dict[str, Any]],
        own: Optional[Dict[str, Any]],
        risk: Dict[str, Any]
    ) -> Tuple[List[str], List[str], List[str], List[str]]:
        pos = []
        neg = []
        catalysts = []
        warnings = list(risk.get("major_risk_factors", []))

        # Technical Evidence
        if tech and tech.get("available"):
            t_score = tech.get("technical_opportunity_score", 50)
            trend = tech.get("trend_direction", "NEUTRAL")
            rsi = tech.get("rsi_14")
            if t_score >= 65:
                pos.append(f"Technical: Strong momentum with score of {t_score:.0f}/100 in {trend.replace('_', ' ')} trend.")
            elif t_score <= 40:
                neg.append(f"Technical: Weak structure with score of {t_score:.0f}/100 and {trend.replace('_', ' ')} trend.")

            if tech.get("is_breakout"):
                pos.append("Technical: Confirmed price breakout with elevated volume expansion.")
            if rsi is not None and rsi > 70:
                warnings.append(f"Technical Overextension: 14-day RSI is high at {rsi:.1f}.")

        # Fundamental Evidence
        if fund and fund.get("available"):
            f_score = fund.get("fundamental_score", 50)
            roe = fund.get("roe")
            rev_growth = fund.get("revenue_growth_yoy")
            pat_growth = fund.get("net_profit_growth_yoy")

            if f_score >= 65:
                pos.append(f"Fundamental: Quality business profile with overall fundamental score of {f_score:.0f}/100.")
            elif f_score <= 40:
                neg.append(f"Fundamental: Subdued financial profile with score of {f_score:.0f}/100.")

            if roe is not None and roe >= 15.0:
                pos.append(f"Profitability: Return on Equity (ROE) is healthy at {roe:.1f}%.")
            if rev_growth is not None and rev_growth > 12.0:
                pos.append(f"Top-Line Expansion: YoY revenue grew by {rev_growth:.1f}%.")
            if pat_growth is not None and pat_growth < 0:
                neg.append(f"Earnings Contraction: Net profit declined by {abs(pat_growth):.1f}% YoY.")

        # News Evidence
        if news and news.get("available"):
            headline = news.get("latest_headline")
            sentiment = news.get("sentiment", "NEUTRAL")
            if headline:
                if sentiment in ["POSITIVE", "VERY_POSITIVE"]:
                    catalysts.append(f"Catalyst: {headline} ({sentiment})")
                    pos.append(f"News Sentiment: Favourable regulatory and business catalyst recorded.")
                elif sentiment in ["NEGATIVE", "VERY_NEGATIVE"]:
                    neg.append(f"Adverse News: {headline} ({sentiment})")

        # Ownership Evidence
        if own and own.get("available"):
            fii_change = own.get("fii_change_pp", 0) or 0
            dii_change = own.get("dii_change_pp", 0) or 0
            fii_consec = own.get("consecutive_fii_accumulation_quarters", 0) or 0

            if fii_change > 0.2:
                pos.append(f"Institutional Flow: Foreign institutions (FIIs) accumulated +{fii_change:.2f} pp QoQ.")
            elif fii_change < -0.2:
                neg.append(f"Institutional Flow: FII holding dropped by {abs(fii_change):.2f} pp QoQ.")

            if dii_change > 0.2:
                pos.append(f"Domestic Support: Domestic mutual funds & institutions expanded holding by +{dii_change:.2f} pp QoQ.")

            if fii_consec >= 2:
                pos.append(f"Smart Money Persistence: Foreign investors accumulated for {fii_consec} consecutive quarters.")

        return pos, neg, catalysts, warnings
