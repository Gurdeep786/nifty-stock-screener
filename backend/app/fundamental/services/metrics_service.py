import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, date, timezone
from sqlalchemy.orm import Session
from app.fundamental.models import FundamentalMetrics, FundamentalProfile
from app.core.logging import logger

CRORE_DIVISOR = 10_000_000.0


class FundamentalMetricsService:
    """
    Computes financial ratios, profitability, balance sheet health, cash conversion,
    and growth trajectories across annual and quarterly periods.
    Provides sector-aware metrics (e.g. specialized evaluation for Banks & NBFCs).
    """

    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _safe_div(numerator: Optional[float], denominator: Optional[float], multiplier: float = 1.0) -> Optional[float]:
        if numerator is None or denominator is None or pd.isna(numerator) or pd.isna(denominator):
            return None
        if denominator == 0 or np.isinf(denominator) or np.isnan(denominator):
            return None
        res = (float(numerator) / float(denominator)) * multiplier
        if np.isnan(res) or np.isinf(res):
            return None
        return round(res, 2)

    @staticmethod
    def _pct_change(current: Optional[float], prior: Optional[float]) -> Optional[float]:
        if current is None or prior is None or pd.isna(current) or pd.isna(prior):
            return None
        if prior <= 0 or np.isnan(prior) or np.isinf(prior):
            # When prior is negative or zero, percentage change is mathematically ambiguous
            return None
        return round(((current - prior) / prior) * 100.0, 2)

    def _extract_metric(self, raw_data: Dict[str, Any], candidates: List[str]) -> Optional[float]:
        """Case-insensitive matching for financial line items."""
        if not raw_data:
            return None
        data_lower = {k.strip().lower(): v for k, v in raw_data.items() if v is not None}
        for cand in candidates:
            c_low = cand.strip().lower()
            if c_low in data_lower:
                val = data_lower[c_low]
                try:
                    return float(val)
                except (ValueError, TypeError):
                    continue
        return None

    def compute_metrics_for_period(
        self,
        symbol: str,
        period: str,
        statement_date: date,
        period_type: str,
        income_stmt: Dict[str, Any],
        balance_sheet: Dict[str, Any],
        cash_flow: Dict[str, Any],
        profile: Optional[FundamentalProfile] = None,
        valuation_dict: Optional[Dict[str, Any]] = None,
        prior_metrics: Optional[FundamentalMetrics] = None,
        prior_year_metrics: Optional[FundamentalMetrics] = None
    ) -> FundamentalMetrics:
        """Computes all fundamental ratios for a single reporting session."""

        is_bank = False
        if profile and profile.sector and ("financial" in profile.sector.lower() or "bank" in (profile.industry or "").lower()):
            is_bank = True

        # 1. Income Statement Metrics
        revenue = self._extract_metric(income_stmt, [
            "Total Revenue", "Operating Revenue", "Revenue From Operations", "TotalRevenue", "Interest Income"
        ])
        ebitda = self._extract_metric(income_stmt, ["EBITDA", "Normalized EBITDA"])
        operating_profit = self._extract_metric(income_stmt, [
            "Operating Income", "Operating Profit", "EBIT", "Operating Revenue"
        ])
        net_profit = self._extract_metric(income_stmt, [
            "Net Income", "Net Income Common Stockholders", "Net Profit", "Net Income From Continuing Operation Net Minority Interest"
        ])
        gross_profit = self._extract_metric(income_stmt, ["Gross Profit", "GrossProfit", "Net Interest Income"])
        eps = self._extract_metric(income_stmt, ["Diluted EPS", "Basic EPS", "DilutedEPS"])
        interest_exp = self._extract_metric(income_stmt, ["Interest Expense", "InterestExpense"])

        # Margins
        gross_margin = self._safe_div(gross_profit, revenue, 100.0)
        ebitda_margin = self._safe_div(ebitda, revenue, 100.0)
        operating_margin = self._safe_div(operating_profit, revenue, 100.0)
        net_profit_margin = self._safe_div(net_profit, revenue, 100.0)

        # 2. Balance Sheet Metrics
        total_assets = self._extract_metric(balance_sheet, ["Total Assets", "TotalAssets"])
        total_liab = self._extract_metric(balance_sheet, ["Total Liabilities Net Minority Interest", "Total Liabilities"])
        total_debt = self._extract_metric(balance_sheet, ["Total Debt", "TotalDebt"])
        short_debt = self._extract_metric(balance_sheet, ["Current Debt", "Current Debt And Capital Lease Obligation"])
        long_debt = self._extract_metric(balance_sheet, ["Long Term Debt", "Long Term Debt And Capital Lease Obligation"])
        net_worth = self._extract_metric(balance_sheet, ["Stockholders Equity", "Total Equity Gross Minority Interest", "Common Stock Equity"])
        working_cap = self._extract_metric(balance_sheet, ["Working Capital"])
        curr_assets = self._extract_metric(balance_sheet, ["Current Assets"])
        curr_liab = self._extract_metric(balance_sheet, ["Current Liabilities"])
        inventory = self._extract_metric(balance_sheet, ["Inventory"])

        # Ratios
        debt_to_equity = self._safe_div(total_debt, net_worth) if not is_bank else None
        current_ratio = self._safe_div(curr_assets, curr_liab) if not is_bank else None
        quick_assets = (curr_assets - (inventory or 0.0)) if curr_assets is not None else None
        quick_ratio = self._safe_div(quick_assets, curr_liab) if not is_bank else None
        interest_cov = self._safe_div(operating_profit, interest_exp) if not is_bank else None

        # 3. Cash Flow Metrics
        cfo = self._extract_metric(cash_flow, [
            "Operating Cash Flow", "Cash Flowsfromusedin Operating Activities", "OperatingCashFlow"
        ])
        cfi = self._extract_metric(cash_flow, ["Investing Cash Flow", "Cash Flowsfromusedin Investing Activities"])
        cff = self._extract_metric(cash_flow, ["Financing Cash Flow", "Cash Flowsfromusedin Financing Activities"])
        capex = self._extract_metric(cash_flow, ["Capital Expenditure", "CapitalExpenditure"])
        fcf = self._extract_metric(cash_flow, ["Free Cash Flow", "FreeCashFlow"])
        if fcf is None and cfo is not None and capex is not None:
            fcf = round(cfo - abs(capex), 2)

        cash_conv = self._safe_div(cfo, net_profit) if net_profit and net_profit > 0 else None

        # 4. Profitability Ratios
        roe = self._safe_div(net_profit, net_worth, 100.0)
        roa = self._safe_div(net_profit, total_assets, 100.0)
        capital_employed = (total_assets - (curr_liab or 0.0)) if total_assets is not None else None
        roce = self._safe_div(operating_profit, capital_employed, 100.0) if not is_bank else roe
        asset_turnover = self._safe_div(revenue, total_assets)

        # 5. Growth Calculations
        rev_growth_yoy = None
        pat_growth_yoy = None
        eps_growth_yoy = None
        if prior_year_metrics:
            rev_growth_yoy = self._pct_change(revenue, prior_year_metrics.revenue_crore)
            pat_growth_yoy = self._pct_change(net_profit, prior_year_metrics.net_profit_crore)
            eps_growth_yoy = self._pct_change(eps, prior_year_metrics.eps)

        rev_growth_qoq = None
        pat_growth_qoq = None
        if prior_metrics and period_type == "QUARTERLY":
            rev_growth_qoq = self._pct_change(revenue, prior_metrics.revenue_crore)
            pat_growth_qoq = self._pct_change(net_profit, prior_metrics.net_profit_crore)

        # Growth Trajectory Evaluation
        growth_trajectory = "INSUFFICIENT_DATA"
        if rev_growth_yoy is not None and pat_growth_yoy is not None:
            if rev_growth_yoy > 15.0 and pat_growth_yoy > 15.0:
                growth_trajectory = "ACCELERATING_GROWTH"
            elif rev_growth_yoy > 0 and pat_growth_yoy > 0:
                growth_trajectory = "CONSISTENT_GROWTH"
            elif rev_growth_yoy > 0 and pat_growth_yoy < 0:
                growth_trajectory = "SLOWING_GROWTH"
            elif rev_growth_yoy < 0 and pat_growth_yoy < 0:
                growth_trajectory = "DECLINING"
            else:
                growth_trajectory = "VOLATILE"

        # 6. Valuation Overrides if live valuation dict supplied
        v = valuation_dict or {}
        pe = v.get("pe_ratio")
        f_pe = v.get("forward_pe")
        pb = v.get("pb_ratio")
        ps = v.get("ps_ratio")
        ev_ebitda = v.get("ev_to_ebitda")
        div_yield = v.get("dividend_yield")
        payout = v.get("payout_ratio")

        # Fallback to valuation dict if statements were incomplete
        if roe is None: roe = v.get("roe")
        if roa is None: roa = v.get("roa")
        if gross_margin is None: gross_margin = v.get("gross_margin")
        if operating_margin is None: operating_margin = v.get("operating_margin")
        if net_profit_margin is None: net_profit_margin = v.get("net_profit_margin")
        if debt_to_equity is None and not is_bank: debt_to_equity = v.get("debt_to_equity")
        if current_ratio is None and not is_bank: current_ratio = v.get("current_ratio")
        if quick_ratio is None and not is_bank: quick_ratio = v.get("quick_ratio")
        if fcf is None: fcf = v.get("free_cash_flow")
        if cfo is None: cfo = v.get("operating_cash_flow")
        if rev_growth_yoy is None: rev_growth_yoy = v.get("revenue_growth")
        if pat_growth_yoy is None: pat_growth_yoy = v.get("earnings_growth")

        # Bank specific
        net_int_margin = gross_margin if is_bank else None

        metrics = FundamentalMetrics(
            symbol=symbol,
            period=period,
            statement_date=statement_date,
            period_type=period_type,
            report_type="CONSOLIDATED",
            revenue_crore=revenue,
            revenue_growth_yoy=rev_growth_yoy,
            revenue_growth_qoq=rev_growth_qoq,
            operating_profit_crore=operating_profit,
            ebitda_crore=ebitda,
            ebitda_margin=ebitda_margin,
            net_profit_crore=net_profit,
            net_profit_growth_yoy=pat_growth_yoy,
            net_profit_growth_qoq=pat_growth_qoq,
            eps=eps,
            eps_growth_yoy=eps_growth_yoy,
            operating_margin=operating_margin,
            net_profit_margin=net_profit_margin,
            gross_margin=gross_margin,
            total_assets_crore=total_assets,
            total_liabilities_crore=total_liab,
            total_debt_crore=total_debt,
            short_term_debt_crore=short_debt,
            long_term_debt_crore=long_debt,
            debt_to_equity=debt_to_equity,
            current_ratio=current_ratio,
            quick_ratio=quick_ratio,
            net_worth_crore=net_worth,
            working_capital_crore=working_cap,
            operating_cash_flow_crore=cfo,
            investing_cash_flow_crore=cfi,
            financing_cash_flow_crore=cff,
            free_cash_flow_crore=fcf,
            capex_crore=capex,
            cash_conversion_ratio=cash_conv,
            roe=roe,
            roce=roce,
            roa=roa,
            asset_turnover=asset_turnover,
            pe_ratio=pe,
            forward_pe=f_pe,
            pb_ratio=pb,
            ps_ratio=ps,
            ev_to_ebitda=ev_ebitda,
            dividend_yield=div_yield,
            payout_ratio=payout,
            interest_coverage=interest_cov,
            net_interest_margin=net_int_margin,
            growth_trajectory=growth_trajectory,
            data_source="calculated",
            calculated_at=datetime.now(timezone.utc)
        )

        return metrics

