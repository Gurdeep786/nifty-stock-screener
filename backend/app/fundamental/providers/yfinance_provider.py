import numpy as np
import pandas as pd
import yfinance as yf
from typing import Dict, Any, Optional
from datetime import datetime, timezone
from app.fundamental.providers.base import BaseFundamentalDataProvider
from app.core.logging import logger

CRORE_DIVISOR = 10_000_000.0  # 1 Crore = 10 Million INR


class YFinanceFundamentalProvider(BaseFundamentalDataProvider):
    """
    Production-grade financial statement and valuation provider for Indian Equities.
    Fetches official corporate financials via Yahoo Finance for NSE and BSE stocks.
    Converts absolute currency figures to INR Crores.
    """

    @property
    def provider_name(self) -> str:
        return "yfinance_in"

    def _resolve_ticker(self, symbol: str) -> str:
        """Appends .NS for Indian NSE stocks if not already qualified."""
        sym = symbol.strip().upper()
        if sym.endswith(".NS") or sym.endswith(".BO"):
            return sym
        return f"{sym}.NS"

    def get_company_profile(self, symbol: str) -> Optional[Dict[str, Any]]:
        ticker_str = self._resolve_ticker(symbol)
        try:
            t = yf.Ticker(ticker_str)
            info = t.info or {}
            if not info or ("shortName" not in info and "longName" not in info):
                # Try BSE fallback if NSE yields empty info
                if not symbol.endswith(".BO"):
                    bse_ticker = f"{symbol.split('.')[0]}.BO"
                    t = yf.Ticker(bse_ticker)
                    info = t.info or {}

            if not info:
                logger.warning(f"No profile metadata returned for {symbol}")
                return None

            company_name = info.get("longName") or info.get("shortName") or symbol
            mcap = info.get("marketCap")
            ev = info.get("enterpriseValue")
            cur_price = info.get("currentPrice") or info.get("regularMarketPrice")

            mcap_crore = round(float(mcap) / CRORE_DIVISOR, 2) if mcap and mcap > 0 else None
            ev_crore = round(float(ev) / CRORE_DIVISOR, 2) if ev and ev > 0 else None

            mrq_ts = info.get("mostRecentQuarter")
            mrq_date = datetime.fromtimestamp(mrq_ts, tz=timezone.utc).date() if mrq_ts else None

            return {
                "symbol": symbol.split(".")[0],
                "company_name": company_name,
                "sector": info.get("sector") or "Diversified",
                "industry": info.get("industry") or "General",
                "market_cap_crore": mcap_crore,
                "enterprise_value_crore": ev_crore,
                "current_price": round(float(cur_price), 2) if cur_price else None,
                "currency": info.get("financialCurrency") or info.get("currency") or "INR",
                "website": info.get("website"),
                "business_summary": info.get("longBusinessSummary"),
                "employees": info.get("fullTimeEmployees"),
                "data_source": self.provider_name,
                "most_recent_quarter": mrq_date
            }
        except Exception as e:
            logger.error(f"Error fetching profile for {symbol}: {e}")
            return None

    def get_financial_statements(self, symbol: str) -> Dict[str, Any]:
        ticker_str = self._resolve_ticker(symbol)
        t = yf.Ticker(ticker_str)

        res = {
            "annual_income": pd.DataFrame(),
            "quarterly_income": pd.DataFrame(),
            "annual_balance_sheet": pd.DataFrame(),
            "quarterly_balance_sheet": pd.DataFrame(),
            "annual_cash_flow": pd.DataFrame(),
            "quarterly_cash_flow": pd.DataFrame(),
        }

        try:
            if hasattr(t, "financials") and t.financials is not None and not t.financials.empty:
                res["annual_income"] = t.financials
            if hasattr(t, "quarterly_financials") and t.quarterly_financials is not None and not t.quarterly_financials.empty:
                res["quarterly_income"] = t.quarterly_financials
            if hasattr(t, "balance_sheet") and t.balance_sheet is not None and not t.balance_sheet.empty:
                res["annual_balance_sheet"] = t.balance_sheet
            if hasattr(t, "quarterly_balance_sheet") and t.quarterly_balance_sheet is not None and not t.quarterly_balance_sheet.empty:
                res["quarterly_balance_sheet"] = t.quarterly_balance_sheet
            if hasattr(t, "cashflow") and t.cashflow is not None and not t.cashflow.empty:
                res["annual_cash_flow"] = t.cashflow
            if hasattr(t, "quarterly_cashflow") and t.quarterly_cashflow is not None and not t.quarterly_cashflow.empty:
                res["quarterly_cash_flow"] = t.quarterly_cashflow
        except Exception as e:
            logger.error(f"Error retrieving statements for {symbol}: {e}")

        return res

    def get_valuation_and_market_data(self, symbol: str) -> Optional[Dict[str, Any]]:
        ticker_str = self._resolve_ticker(symbol)
        try:
            t = yf.Ticker(ticker_str)
            info = t.info or {}
            if not info:
                return None

            pe = info.get("trailingPE")
            f_pe = info.get("forwardPE")
            pb = info.get("priceToBook")
            ps = info.get("priceToSalesTrailing12Months")
            ev_ebitda = info.get("enterpriseToEbitda")
            div_yield = info.get("dividendYield")
            if div_yield is not None:
                # yfinance often returns 0.015 for 1.5%
                div_yield = div_yield * 100.0 if div_yield < 1.0 else div_yield
            payout = info.get("payoutRatio")
            if payout is not None:
                payout = payout * 100.0 if payout < 1.0 else payout

            return {
                "pe_ratio": round(float(pe), 2) if pe and pe > 0 and not np.isinf(pe) else None,
                "forward_pe": round(float(f_pe), 2) if f_pe and f_pe > 0 and not np.isinf(f_pe) else None,
                "pb_ratio": round(float(pb), 2) if pb and pb > 0 and not np.isinf(pb) else None,
                "ps_ratio": round(float(ps), 2) if ps and ps > 0 and not np.isinf(ps) else None,
                "ev_to_ebitda": round(float(ev_ebitda), 2) if ev_ebitda and ev_ebitda > 0 and not np.isinf(ev_ebitda) else None,
                "dividend_yield": round(float(div_yield), 2) if div_yield and div_yield >= 0 else None,
                "payout_ratio": round(float(payout), 2) if payout and payout >= 0 else None,
                "roe": round(float(info.get("returnOnEquity") * 100.0), 2) if info.get("returnOnEquity") is not None else None,
                "roa": round(float(info.get("returnOnAssets") * 100.0), 2) if info.get("returnOnAssets") is not None else None,
                "gross_margin": round(float(info.get("grossMargins") * 100.0), 2) if info.get("grossMargins") is not None else None,
                "operating_margin": round(float(info.get("operatingMargins") * 100.0), 2) if info.get("operatingMargins") is not None else None,
                "net_profit_margin": round(float(info.get("profitMargins") * 100.0), 2) if info.get("profitMargins") is not None else None,
                "revenue_growth": round(float(info.get("revenueGrowth") * 100.0), 2) if info.get("revenueGrowth") is not None else None,
                "earnings_growth": round(float(info.get("earningsGrowth") * 100.0), 2) if info.get("earningsGrowth") is not None else None,
                "total_debt": round(float(info.get("totalDebt")) / CRORE_DIVISOR, 2) if info.get("totalDebt") is not None else None,
                "debt_to_equity": round(float(info.get("debtToEquity") / 100.0), 2) if info.get("debtToEquity") is not None else None,
                "current_ratio": round(float(info.get("currentRatio")), 2) if info.get("currentRatio") is not None else None,
                "quick_ratio": round(float(info.get("quickRatio")), 2) if info.get("quickRatio") is not None else None,
                "free_cash_flow": round(float(info.get("freeCashflow")) / CRORE_DIVISOR, 2) if info.get("freeCashflow") is not None else None,
                "operating_cash_flow": round(float(info.get("operatingCashflow")) / CRORE_DIVISOR, 2) if info.get("operatingCashflow") is not None else None,
            }
        except Exception as e:
            logger.error(f"Error fetching valuation for {symbol}: {e}")
            return None

