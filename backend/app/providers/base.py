from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
import pandas as pd


class BaseMarketDataProvider(ABC):
    """Abstract interface for all market data providers (e.g., yfinance, NSE, broker APIs)."""

    @abstractmethod
    def get_universe(self, index_name: str = "NIFTY 500") -> List[Dict[str, Any]]:
        """
        Fetch constituents of a stock universe.
        Returns list of dicts with: symbol, company_name, isin, sector, industry.
        """
        pass

    @abstractmethod
    def get_historical_ohlcv(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        period: Optional[str] = "2y",
    ) -> pd.DataFrame:
        """
        Download daily OHLCV historical records for a given stock symbol.
        Returns DataFrame with columns: ['Date', 'Open', 'High', 'Low', 'Close', 'Adj Close', 'Volume'].
        """
        pass

    @abstractmethod
    def validate_symbol(self, symbol: str) -> bool:
        """Verify if a symbol exists on the provider."""
        pass

