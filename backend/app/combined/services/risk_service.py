from typing import Dict, Any, List, Optional


class IndependentRiskService:
    """
    Evaluates multi-dimensional stock risk completely independently from the opportunity score.
    Covers Financial, Leverage, Liquidity, Volatility, Pledge, Ownership, News, and Data risks.
    """

    FINANCIAL_SECTORS = ["FINANCIAL SERVICES", "BANKS", "BANKING", "NBFC", "INSURANCE"]

    @classmethod
    def evaluate_risk(
        cls,
        symbol: str,
        sector: Optional[str],
        tech_data: Optional[Dict[str, Any]],
        fund_data: Optional[Dict[str, Any]],
        news_data: Optional[Dict[str, Any]],
        own_data: Optional[Dict[str, Any]],
        confidence_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Calculates independent risk score (0-100), risk tier, breakdown, and warning factors.
        """
        is_financial_company = (sector and any(fs in sector.upper() for fs in cls.FINANCIAL_SECTORS))
        major_risk_factors = []
        breakdown = {
            "financial_risk": 20.0,
            "liquidity_risk": 20.0,
            "volatility_risk": 20.0,
            "technical_risk": 20.0,
            "pledge_risk": 0.0,
            "ownership_risk": 20.0,
            "news_risk": 20.0,
            "data_quality_risk": 20.0
        }

        # 1. Promoter Pledge Risk (Critical Override)
        pledge_pct_of_promoter = 0.0
        pledge_pct_of_total = 0.0
        if own_data:
            pledge_pct_of_promoter = float(own_data.get("promoter_pledged_pct", 0.0) or 0.0)
            pledge_pct_of_total = float(own_data.get("promoter_pledged_total_pct", 0.0) or 0.0)
            pledge_status = own_data.get("promoter_pledge_status", "NO_PLEDGE")

            if pledge_pct_of_promoter >= 20.0 or pledge_pct_of_total >= 10.0 or pledge_status == "CRITICAL_PLEDGE_RISK":
                breakdown["pledge_risk"] = 90.0
                major_risk_factors.append(
                    f"CRITICAL PLEDGE ALERT: Promoter has encumbered {pledge_pct_of_promoter:.1f}% of stake ({pledge_pct_of_total:.1f}% of total shares)."
                )
            elif pledge_pct_of_promoter >= 5.0:
                breakdown["pledge_risk"] = 50.0
                major_risk_factors.append(
                    f"Moderate Promoter Pledge: {pledge_pct_of_promoter:.1f}% of promoter holding is pledged to lenders."
                )
            else:
                breakdown["pledge_risk"] = 5.0

        # 2. Financial & Solvency Risk (Industry Appropriate)
        if fund_data and fund_data.get("available"):
            fund_risk_score = float(fund_data.get("fundamental_risk_score", 30.0) or 30.0)
            de_ratio = fund_data.get("debt_to_equity")
            int_cov = fund_data.get("interest_coverage")
            cfo = fund_data.get("operating_cash_flow_crore")
            pat = fund_data.get("net_profit_crore")
            net_margin = fund_data.get("net_profit_margin")

            fin_risk = fund_risk_score

            # Non-financial companies: Penalize excessive leverage (> 2.0) and poor interest coverage (< 2.0)
            if not is_financial_company:
                if de_ratio is not None and de_ratio > 2.5:
                    fin_risk = max(fin_risk, 75.0)
                    major_risk_factors.append(f"Elevated Leverage: Debt-to-Equity is high at {de_ratio:.2f}x.")
                if int_cov is not None and int_cov < 1.5:
                    fin_risk = max(fin_risk, 80.0)
                    major_risk_factors.append(f"Weak Debt Servicing: Interest coverage ratio is dangerously thin at {int_cov:.1f}x.")

            # Negative cash flow from operations despite positive net profit
            if cfo is not None and pat is not None and pat > 0 and cfo < 0:
                fin_risk = max(fin_risk, 65.0)
                major_risk_factors.append("Poor Earnings Quality: Operating cash flow is negative despite positive accounting profits.")

            # Loss making / deteriorating margins
            if net_margin is not None and net_margin < 0:
                fin_risk = max(fin_risk, 80.0)
                major_risk_factors.append("Operating Loss: Company is currently operating with negative net profit margins.")

            breakdown["financial_risk"] = min(100.0, max(10.0, fin_risk))
        else:
            breakdown["financial_risk"] = 50.0  # Moderate uncertainty

        # 3. Technical & Momentum Risk
        if tech_data and tech_data.get("available"):
            trend_dir = tech_data.get("trend_direction", "NEUTRAL")
            risk_score_tech = float(tech_data.get("risk_score", 30.0) or 30.0)
            atr_pct = tech_data.get("atr_pct")

            tech_risk = risk_score_tech
            if trend_dir in ["STRONG_BEARISH", "BEARISH"]:
                tech_risk = max(tech_risk, 70.0)
                major_risk_factors.append(f"Technical Breakdown: Stock is entrenched in a {trend_dir.replace('_', ' ')} trend below key moving averages.")

            # Volatility
            if atr_pct is not None and atr_pct > 4.5:
                breakdown["volatility_risk"] = min(90.0, atr_pct * 15.0)
                major_risk_factors.append(f"Excessive Volatility: ATR percentage is elevated at {atr_pct:.1f}% daily swing potential.")
            else:
                breakdown["volatility_risk"] = 25.0

            # Liquidity
            liq_tier = tech_data.get("liquidity_tier", "MEDIUM")
            if liq_tier in ["LOW", "ILLIQUID"]:
                breakdown["liquidity_risk"] = 80.0
                major_risk_factors.append("Low Trading Liquidity: Narrow volume may cause severe slippage during exits.")
            else:
                breakdown["liquidity_risk"] = 15.0

            breakdown["technical_risk"] = min(100.0, max(10.0, tech_risk))
        else:
            breakdown["technical_risk"] = 50.0

        # 4. Ownership Distribution Risk
        if own_data and own_data.get("available"):
            fii_change = own_data.get("fii_change_pp", 0.0) or 0.0
            dii_change = own_data.get("dii_change_pp", 0.0) or 0.0
            flow_cat = own_data.get("foreign_flow_category", "")

            own_risk = 25.0
            if fii_change < -1.0:
                own_risk = max(own_risk, 65.0)
                major_risk_factors.append(f"Foreign Institutional Selling: FII holding decreased by {abs(fii_change):.2f} pp QoQ.")
            if flow_cat == "FOREIGN_DISTRIBUTION":
                own_risk = max(own_risk, 75.0)
                major_risk_factors.append("Multi-Quarter Institutional Liquidation: Persistent foreign distribution detected.")

            breakdown["ownership_risk"] = own_risk

        # 5. News Sentiment & Catalyst Risk
        if news_data and news_data.get("available"):
            news_sent = news_data.get("sentiment", "NEUTRAL")
            news_risk = 20.0
            if news_sent in ["NEGATIVE", "VERY_NEGATIVE"]:
                news_risk = 75.0
                major_risk_factors.append("Adverse News Sentiment: Recent negative regulatory, legal, or operating developments recorded.")
            breakdown["news_risk"] = news_risk

        # 6. Data Quality Risk
        conf_cat = confidence_data.get("confidence_category", "MEDIUM")
        if conf_cat == "INSUFFICIENT":
            breakdown["data_quality_risk"] = 80.0
            major_risk_factors.append("Data Incompleteness Risk: Critical financial or technical indicators are missing.")
        elif conf_cat == "LOW":
            breakdown["data_quality_risk"] = 55.0
        else:
            breakdown["data_quality_risk"] = 15.0

        # Composite Risk Calculation
        # Critical pledge immediately triggers high risk floor
        base_composite = (
            breakdown["financial_risk"] * 0.25 +
            breakdown["technical_risk"] * 0.20 +
            breakdown["ownership_risk"] * 0.15 +
            breakdown["pledge_risk"] * 0.15 +
            breakdown["liquidity_risk"] * 0.10 +
            breakdown["volatility_risk"] * 0.05 +
            breakdown["news_risk"] * 0.05 +
            breakdown["data_quality_risk"] * 0.05
        )

        if breakdown["pledge_risk"] >= 80.0:
            composite_risk = max(base_composite, 75.0)
        else:
            composite_risk = base_composite

        composite_risk = round(min(100.0, max(0.0, composite_risk)), 1)

        # Categorisation
        if composite_risk >= 75.0:
            risk_category = "VERY_HIGH"
        elif composite_risk >= 50.0:
            risk_category = "HIGH"
        elif composite_risk >= 25.0:
            risk_category = "MODERATE"
        else:
            risk_category = "LOW"

        return {
            "risk_score": composite_risk,
            "risk_category": risk_category,
            "risk_breakdown": breakdown,
            "major_risk_factors": major_risk_factors
        }

