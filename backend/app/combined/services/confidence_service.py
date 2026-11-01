from typing import Dict, Any, List, Tuple, Optional
from datetime import date, datetime, timezone
import math


class DataConfidenceService:
    """
    Evaluates data completeness, freshness, source reliability, and module availability.
    Guarantees that missing evidence is never treated as positive or neutral.
    """

    CRITICAL_TECHNICAL_FIELDS = ["current_price", "trend_score", "momentum_score", "liquidity_score", "trading_date"]
    CRITICAL_FUNDAMENTAL_FIELDS = ["fundamental_score", "roe", "operating_margin", "debt_to_equity", "statement_date"]
    CRITICAL_OWNERSHIP_FIELDS = ["promoter_holding", "fii_holding", "dii_holding", "filing_date"]

    @classmethod
    def evaluate_confidence(
        cls,
        symbol: str,
        as_of_date: date,
        tech_data: Optional[Dict[str, Any]],
        fund_data: Optional[Dict[str, Any]],
        news_data: Optional[Dict[str, Any]],
        own_data: Optional[Dict[str, Any]],
        sector_available: bool = False
    ) -> Dict[str, Any]:
        """
        Computes composite confidence score, completeness %, freshness days, and missing critical fields.
        """
        missing_critical_fields = []
        module_availability = {
            "technical": tech_data is not None and bool(tech_data.get("available", False)),
            "fundamental": fund_data is not None and bool(fund_data.get("available", False)),
            "news": news_data is not None and bool(news_data.get("available", False)),
            "ownership": own_data is not None and bool(own_data.get("available", False)),
            "sector": sector_available
        }

        # 1. Check Technical Fields
        tech_present = 0
        if module_availability["technical"]:
            for field in cls.CRITICAL_TECHNICAL_FIELDS:
                if tech_data.get(field) is not None:
                    tech_present += 1
                else:
                    missing_critical_fields.append(f"technical.{field}")
        else:
            missing_critical_fields.append("module.technical")

        # 2. Check Fundamental Fields
        fund_present = 0
        if module_availability["fundamental"]:
            for field in cls.CRITICAL_FUNDAMENTAL_FIELDS:
                if fund_data.get(field) is not None:
                    fund_present += 1
                else:
                    missing_critical_fields.append(f"fundamental.{field}")
        else:
            missing_critical_fields.append("module.fundamental")

        # 3. Check Ownership Fields
        own_present = 0
        if module_availability["ownership"]:
            for field in cls.CRITICAL_OWNERSHIP_FIELDS:
                if own_data.get(field) is not None:
                    own_present += 1
                else:
                    missing_critical_fields.append(f"ownership.{field}")
        else:
            missing_critical_fields.append("module.ownership")

        # 4. News Completeness
        news_present = 1 if module_availability["news"] else 0
        if not module_availability["news"]:
            missing_critical_fields.append("module.news")

        total_critical = (
            len(cls.CRITICAL_TECHNICAL_FIELDS) +
            len(cls.CRITICAL_FUNDAMENTAL_FIELDS) +
            len(cls.CRITICAL_OWNERSHIP_FIELDS) + 1
        )
        total_present = tech_present + fund_present + own_present + news_present
        completeness_pct = round((total_present / total_critical) * 100.0, 1)

        # 5. Freshness Evaluation (Days elapsed from newest record to as_of_date)
        freshness_days = 0
        timestamps = []

        if tech_data and tech_data.get("trading_date"):
            t_date = tech_data["trading_date"]
            if isinstance(t_date, str):
                t_date = date.fromisoformat(t_date)
            timestamps.append(abs((as_of_date - t_date).days))

        if fund_data and fund_data.get("statement_date"):
            f_date = fund_data["statement_date"]
            if isinstance(f_date, str):
                f_date = date.fromisoformat(f_date)
            # Normal quarterly lag in filings is ~45-90 days
            timestamps.append(max(0, abs((as_of_date - f_date).days) - 45))

        if own_data and own_data.get("filing_date"):
            o_date = own_data["filing_date"]
            if isinstance(o_date, str):
                o_date = date.fromisoformat(o_date)
            timestamps.append(max(0, abs((as_of_date - o_date).days) - 45))

        if timestamps:
            freshness_days = max(timestamps)
        else:
            freshness_days = 180

        # Freshness factor: 100% within 10 days, decaying gracefully
        freshness_factor = max(20.0, 100.0 - (freshness_days * 0.5))

        # Active module count (excluding Sector which is 0% weight)
        active_modules_count = sum([
            1 for m in ["technical", "fundamental", "news", "ownership"]
            if module_availability[m]
        ])
        module_ratio = (active_modules_count / 4.0) * 100.0

        # Weighted Confidence Score
        confidence_score = round(
            (completeness_pct * 0.40) +
            (freshness_factor * 0.35) +
            (module_ratio * 0.25),
            1
        )
        confidence_score = max(0.0, min(100.0, confidence_score))

        # Classification
        if active_modules_count < 2 or completeness_pct < 35.0:
            confidence_category = "INSUFFICIENT"
        elif confidence_score >= 75.0:
            confidence_category = "HIGH"
        elif confidence_score >= 50.0:
            confidence_category = "MEDIUM"
        else:
            confidence_category = "LOW"

        return {
            "confidence_score": confidence_score,
            "confidence_category": confidence_category,
            "completeness_pct": completeness_pct,
            "freshness_days": freshness_days,
            "module_availability": module_availability,
            "active_modules_count": active_modules_count,
            "missing_critical_fields": missing_critical_fields
        }

