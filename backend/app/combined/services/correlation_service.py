from typing import Dict, Any, List, Tuple, Optional


class CorrelationDampeningService:
    """
    Identifies collinear and overlapping evidence across Technical, Fundamental,
    News, and Ownership dimensions to prevent artificial score inflation from double-counting.
    """

    @staticmethod
    def evaluate_collinear_signals(
        tech_data: Optional[Dict[str, Any]],
        fund_data: Optional[Dict[str, Any]],
        news_data: Optional[Dict[str, Any]],
        own_data: Optional[Dict[str, Any]]
    ) -> Tuple[float, List[str]]:
        """
        Calculates correlation penalty and returns explainable notes on overlapping signals.
        Returns: (penalty_points, notes_list)
        """
        penalty = 0.0
        notes = []

        if not tech_data and not fund_data and not news_data and not own_data:
            return 0.0, []

        # 1. Technical Overlap: Confirmed Breakout AND Extreme Momentum
        # Both measure the same surge in short-term buying pressure
        if tech_data:
            is_breakout = tech_data.get("is_breakout", False) or tech_data.get("breakout_score", 0) > 75
            momentum_score = tech_data.get("momentum_score", 0) or 0
            rsi = tech_data.get("rsi_14")
            if is_breakout and (momentum_score > 80 or (rsi is not None and rsi > 70)):
                penalty += 2.0
                notes.append(
                    "Technical Collinearity: Breakout score and Momentum (RSI/MACD) reflect the same price acceleration; dampened by 2.0 pts."
                )

        # 2. Fundamental Overlap: High Revenue Growth YoY AND High Net Profit Growth YoY
        # Dual growth metrics reflect the same top-line-driven operating expansion
        if fund_data:
            rev_growth = fund_data.get("revenue_growth_yoy")
            pat_growth = fund_data.get("net_profit_growth_yoy")
            if rev_growth is not None and pat_growth is not None:
                if rev_growth > 25.0 and pat_growth > 30.0:
                    penalty += 1.5
                    notes.append(
                        "Fundamental Collinearity: Simultaneous high revenue (>25%) and profit growth (>30%) describe identical demand tailwinds; dampened by 1.5 pts."
                    )

        # 3. Ownership & News Overlap: Heavy Institutional Inflow AND Positive Stake-Acquisition / Block-Deal News
        # News announcement of fund buying overlaps with the filed quarterly increase in FII/DII holding
        if own_data and news_data:
            fii_change = own_data.get("fii_change_pp", 0) or 0
            dii_change = own_data.get("dii_change_pp", 0) or 0
            news_sentiment = news_data.get("sentiment", "NEUTRAL")
            news_headline = str(news_data.get("latest_headline", "")).lower()

            has_institutional_news = any(kw in news_headline for kw in ["stake", "buys", "invests", "fii", "dii", "fund", "block deal"])
            if (fii_change > 1.0 or dii_change > 1.0) and news_sentiment in ["POSITIVE", "VERY_POSITIVE"] and has_institutional_news:
                penalty += 2.0
                notes.append(
                    "Cross-Module Overlap: Institutional shareholding accumulation coincides with public reporting of stake acquisitions; dampened by 2.0 pts."
                )

        # 4. Technical Breakout AND Positive Earnings News Catalyst
        # Price broke out as a direct reaction to the published earnings news
        if tech_data and news_data:
            is_breakout = tech_data.get("is_breakout", False) or tech_data.get("breakout_score", 0) > 75
            category = news_data.get("category", "")
            if is_breakout and category == "EARNINGS_ANNOUNCEMENT":
                penalty += 1.5
                notes.append(
                    "Cross-Module Collinearity: Technical breakout occurred directly on earnings disclosure; dampened by 1.5 pts to prevent duplicate reward."
                )

        # Cap maximum correlation penalty to 6.0 points
        total_penalty = min(penalty, 6.0)
        return total_penalty, notes

