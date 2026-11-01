from typing import Dict, Any, List, Optional
from app.news.models import NewsImpactAnalysis, NewsArticle


class NewsImpactScoringService:
    @classmethod
    def evaluate_article_impact(
        cls,
        article: NewsArticle,
        source_reliability: float = 85.0,
        mapped_companies_count: int = 0
    ) -> NewsImpactAnalysis:
        """
        Calculates explainable multi-dimensional impact scores across company,
        sector, and broader market dimensions.
        """
        sentiment = article.sentiment
        category = article.category
        importance = float(article.importance_score or 50.0)

        # 1. Company Impact Score
        company_score = 50.0
        if mapped_companies_count > 0:
            if sentiment == "POSITIVE":
                company_score = min(100.0, 50.0 + (importance * 0.40))
            elif sentiment == "NEGATIVE":
                company_score = max(0.0, 50.0 - (importance * 0.40))
            else:
                company_score = 50.0

        # 2. Sector Impact Score
        sector_score = 50.0
        if category in ["SECTOR_SPECIFIC", "COMMODITY", "REGULATORY", "ECONOMIC_POLICY"]:
            if sentiment == "POSITIVE":
                sector_score = min(100.0, 50.0 + (importance * 0.35))
            elif sentiment == "NEGATIVE":
                sector_score = max(0.0, 50.0 - (importance * 0.35))

        # 3. Broader Market Impact Score
        market_score = 50.0
        if category in ["INDIAN_MARKET", "GLOBAL_MARKET", "ECONOMIC_POLICY", "GEOPOLITICAL"]:
            if sentiment == "POSITIVE":
                market_score = min(100.0, 50.0 + (importance * 0.30))
            elif sentiment == "NEGATIVE":
                market_score = max(0.0, 50.0 - (importance * 0.30))

        # 4. Overall Impact Direction
        if sentiment == "POSITIVE" and importance >= 70.0:
            overall_dir = "VERY_POSITIVE"
        elif sentiment == "POSITIVE":
            overall_dir = "POSITIVE"
        elif sentiment == "NEGATIVE" and importance >= 70.0:
            overall_dir = "VERY_NEGATIVE"
        elif sentiment == "NEGATIVE":
            overall_dir = "NEGATIVE"
        elif sentiment == "MIXED":
            overall_dir = "UNCERTAIN"
        else:
            overall_dir = "NEUTRAL"

        # 5. Impact Confidence Score (0-100)
        # Weighted by source reliability (60%) and importance (40%)
        confidence = (source_reliability * 0.60) + (importance * 0.40)
        confidence = round(min(100.0, max(20.0, confidence)), 1)

        # 6. Explanations (Distinguishing fundamental business impact vs short-term market reaction)
        biz_explanation = (
            f"Evaluated as {overall_dir} for core operations based on {category} developments. "
            f"Directly influences capacity utilization, margin spreads, or revenue visibility."
        )
        if sentiment == "NEGATIVE":
            biz_explanation = (
                f"Negative operational friction detected. Potential margin compression or regulatory "
                f"compliance overhead affecting operating cash flow."
            )
        elif sentiment == "NEUTRAL":
            biz_explanation = "Routine or non-material corporate development with no structural change to earnings baseline."

        market_reaction = (
            f"Short-term sentiment expected to lean {overall_dir.lower().replace('_', ' ')}. "
            f"Note: Immediate market reaction may already be discounted into current price discovery."
        )

        risks = (
            "Assessment relies on publicly disclosed filings and press coverage. "
            "Execution delays, broader macro volatility, or counter-party disputes could alter the outcome."
        )

        return NewsImpactAnalysis(
            company_impact_score=round(company_score, 1),
            sector_impact_score=round(sector_score, 1),
            market_impact_score=round(market_score, 1),
            overall_impact_direction=overall_dir,
            confidence_score=confidence,
            business_impact_explanation=biz_explanation,
            market_reaction_explanation=market_reaction,
            risks_and_uncertainties=risks
        )

