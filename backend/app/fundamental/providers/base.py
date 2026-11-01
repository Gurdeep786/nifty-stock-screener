from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
import pandas as pd


class BaseFundamentalDataProvider(ABC):
    """
    Abstract interface for Fundamental Market Data Providers.
    Allows seamlessly swapping or combining data sources (e.g., NSE/BSE corporate filings,
    annual report parsers, third-party financial APIs) without altering analytical engines.
    """

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Returns the unique name of the data provider."""
        pass

    @abstractmethod
    def get_company_profile(self, symbol: str) -> Optional[Dict[str, Any]]:
        """
        Fetches company overview, sector, industry, market cap, and descriptive metadata.
        """
        pass

    @abstractmethod
    def get_financial_statements(self, symbol: str) -> Dict[str, Any]:
        """
        Fetches annual and quarterly Income Statements, Balance Sheets, and Cash Flow statements.
        Returns dictionary with keys:
            - annual_income: pd.DataFrame
            - quarterly_income: pd.DataFrame
            - annual_balance_sheet: pd.DataFrame
            - quarterly_balance_sheet: pd.DataFrame
            - annual_cash_flow: pd.DataFrame
            - quarterly_cash_flow: pd.DataFrame
        """
        pass

    @abstractmethod
    def get_valuation_and_market_data(self, symbol: str) -> Optional[Dict[str, Any]]:
        """
        Fetches current valuation multiples (P/E, P/B, EV/EBITDA, dividend yield, market cap).
        """
        pass

