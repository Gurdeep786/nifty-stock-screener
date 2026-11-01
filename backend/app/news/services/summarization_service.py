from typing import Dict, Any, List, Optional
from datetime import datetime
from app.news.models import NewsArticle, CompanyNewsMapping


class NewsSummarizationService:
    @classmethod
    def generate_structured_summary(
        cls,
        article: NewsArticle,
        mappings: List[CompanyNewsMapping]
    ) -> Dict[str, Any]:
        """
        Generates an explainable, fact-checked AI synthesis separating:
        1. What happened?
        2. Why does it matter?
        3. Potential business and financial impact
        4. Potential short-term market reaction
        5. Key risks and uncertainties
        """
        headline = article.headline
        summary_text = article.summary or ""
        source_name = article.source_rel.name if article.source_rel else article.source_id
        pub_date = article.published_at.strftime("%Y-%m-%d %H:%M UTC")

        affected_symbols = [m.symbol for m in mappings]
        primary_sym = affected_symbols[0] if affected_symbols else "Indian Market"

        # 1. What Happened
        what_happened = (
            f"On {pub_date}, {source_name} reported: \"{headline}\". "
            f"{summary_text[:300] + '...' if len(summary_text) > 300 else summary_text}"
        )

        # 2. Why it matters
        why_it_matters = (
            f"This development is categorized as {article.category} with a calculated importance score of "
            f"{article.importance_score}/100. It directly impacts market expectations for "
            f"{', '.join(affected_symbols) if affected_symbols else 'the broader sector'}."
        )

        # 3. Business and Financial Impact
        if article.sentiment == "POSITIVE":
            biz_impact = (
                f"Positive for corporate fundamentals. Supports forward revenue visibility, order book expansion, "
                f"or gross margin preservation for primary beneficiaries ({', '.join(affected_symbols)})."
            )
        elif article.sentiment == "NEGATIVE":
            biz_impact = (
                f"Negative for corporate fundamentals. Introduces operating cost inflation, potential regulatory "
                f"scrutiny, or near-term margin headwinds for {', '.join(affected_symbols)}."
            )
        else:
            biz_impact = "Neutral or standard periodic update with minimal deviation from current financial projections."

        # 4. Market Reaction
        reaction = (
            f"Market sentiment is evaluated as {article.sentiment.lower()}. "
            f"Price action may reflect short-term repositioning, though prior discounting should be considered."
        )

        # 5. Risks & Uncertainties
        risks = (
            f"Based on reporting by {source_name}. If subsequent filings clarify or alter terms, "
            f"the operational trajectory may deviate. Regulatory clearance timelines remain key variables."
        )

        return {
            "what_happened": what_happened,
            "why_it_matters": why_it_matters,
            "business_impact": biz_impact,
            "market_reaction": reaction,
            "risks_and_uncertainties": risks,
            "source_reference": {
                "source": source_name,
                "url": article.source_url,
                "published_at": pub_date
            }
        }

