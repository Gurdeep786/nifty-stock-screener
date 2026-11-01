from typing import List, Dict, Any, Optional
from app.fundamental.models import FundamentalMetrics, FundamentalProfile


class FinancialHealthAndRedFlagsService:
    """
    Evaluates evidence-based financial red flags, balance sheet stresses,
    and cash conversion quality. Missing information is never treated as a positive
    or negative finding, but clearly disclosed as a limitation.
    """

    @classmethod
    def evaluate_red_flags(
        cls,
        metrics: FundamentalMetrics,
        profile: Optional[FundamentalProfile] = None
    ) -> List[Dict[str, Any]]:
        red_flags: List[Dict[str, Any]] = []

        is_bank = False
        if profile and profile.sector and ("financial" in profile.sector.lower() or "bank" in (profile.industry or "").lower()):
            is_bank = True

        # 1. High Debt Exposure (Non-Financials)
        if not is_bank and metrics.debt_to_equity is not None:
            if metrics.debt_to_equity > 2.5:
                red_flags.append({
                    "severity": "CRITICAL",
                    "category": "DEBT_RISK",
                    "title": "Severe Debt Exposure",
                    "evidence": f"Debt-to-Equity is {metrics.debt_to_equity:.2f}x (well above the conservative 1.5x threshold)."
                })
            elif metrics.debt_to_equity > 1.8:
                red_flags.append({
                    "severity": "HIGH",
                    "category": "DEBT_RISK",
                    "title": "Elevated Debt Load",
                    "evidence": f"Debt-to-Equity stands at {metrics.debt_to_equity:.2f}x."
                })

        # 2. Debt Servicing Capacity (Interest Coverage)
        if not is_bank and metrics.interest_coverage is not None:
            if metrics.interest_coverage < 1.2:
                red_flags.append({
                    "severity": "CRITICAL",
                    "category": "DEBT_RISK",
                    "title": "Vulnerable Interest Coverage",
                    "evidence": f"Operating profit covers interest expenses by only {metrics.interest_coverage:.1f}x (< 1.5x safe benchmark)."
                })

        # 3. Liquidity & Working Capital Strain
        if not is_bank and metrics.current_ratio is not None:
            if metrics.current_ratio < 0.85:
                red_flags.append({
                    "severity": "HIGH",
                    "category": "LIQUIDITY_RISK",
                    "title": "Working Capital Deficit",
                    "evidence": f"Current ratio of {metrics.current_ratio:.2f}x indicates current liabilities exceed liquid current assets."
                })

        # 4. Cash Flow vs Earnings Divergence (Quality of Earnings)
        cfo = metrics.operating_cash_flow_crore
        pat = metrics.net_profit_crore
        if cfo is not None and pat is not None:
            if pat > 0 and cfo < 0:
                red_flags.append({
                    "severity": "CRITICAL",
                    "category": "CASH_FLOW_RISK",
                    "title": "Negative Operating Cash Flow",
                    "evidence": f"Company reported ₹{pat:.2f} Cr net profit, yet operating cash flow was negative (₹{cfo:.2f} Cr)."
                })
            elif pat > 50.0 and metrics.cash_conversion_ratio is not None and metrics.cash_conversion_ratio < 0.4:
                red_flags.append({
                    "severity": "MEDIUM",
                    "category": "CASH_FLOW_RISK",
                    "title": "Weak Cash Conversion",
                    "evidence": f"Only {metrics.cash_conversion_ratio*100:.1f}% of net profits translated into operating cash flow."
                })

        # 5. Free Cash Flow Burn
        if metrics.free_cash_flow_crore is not None and metrics.free_cash_flow_crore < -100.0:
            red_flags.append({
                "severity": "MEDIUM",
                "category": "CASH_FLOW_RISK",
                "title": "Negative Free Cash Flow",
                "evidence": f"Free cash flow is negative at -₹{abs(metrics.free_cash_flow_crore):.2f} Cr due to heavy CapEx or working capital lockup."
            })

        # 6. Topline & Bottomline Decay
        if metrics.revenue_growth_yoy is not None and metrics.revenue_growth_yoy < -8.0:
            red_flags.append({
                "severity": "HIGH",
                "category": "GROWTH_RISK",
                "title": "Sales Contraction",
                "evidence": f"Revenue contracted by {abs(metrics.revenue_growth_yoy):.1f}% YoY."
            })
        if metrics.net_profit_growth_yoy is not None and metrics.net_profit_growth_yoy < -20.0:
            red_flags.append({
                "severity": "HIGH",
                "category": "GROWTH_RISK",
                "title": "Significant Profit Decline",
                "evidence": f"Net profit dropped by {abs(metrics.net_profit_growth_yoy):.1f}% YoY."
            })

        # 7. Margin Erosion
        if metrics.net_profit_margin is not None and metrics.net_profit_margin < 2.0 and not is_bank:
            red_flags.append({
                "severity": "MEDIUM",
                "category": "PROFITABILITY_RISK",
                "title": "Thin Net Margins",
                "evidence": f"Net profit margin is razor-thin at {metrics.net_profit_margin:.1f}%, leaving minimal buffer against cost inflation."
            })

        return red_flags

