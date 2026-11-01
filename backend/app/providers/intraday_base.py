from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, List
from datetime import date
import pandas as pd


class BaseIntradayDataProvider(ABC):
    """
    Abstract interface for authorized real-time intraday market data providers.
    Provides tick-level or minute-interval candles, market depth, and live quotes.
    """

    @abstractmethod
    def is_authorized(self) -> bool:
        """Returns True only when an authorized, live exchange/broker data session is active."""
        pass

    @abstractmethod
    def get_provider_name(self) -> str:
        """Returns the identifier of the intraday provider (e.g., 'ZerodhaKite', 'Upstox', 'NSEColoFeed')."""
        pass

    @abstractmethod
    def get_intraday_candles(
        self,
        symbol: str,
        interval_minutes: int = 5,
        trading_date: Optional[date] = None
    ) -> pd.DataFrame:
        """
        Fetches genuine intraday candles for the specified session.
        Returns DataFrame with columns: ['timestamp', 'open', 'high', 'low', 'close', 'volume'].
        Must raise PermissionError or RuntimeError if provider is not authorized.
        """
        pass

    @abstractmethod
    def get_live_quote(self, symbol: str) -> Dict[str, Any]:
        """Fetches latest real-time quote, LTP, best bid/ask, and traded volume."""
        pass

    @abstractmethod
    def get_market_depth(self, symbol: str) -> Dict[str, Any]:
        """Fetches Level-2 / 5-deep order book (bids and asks)."""
        pass


class NullIntradayDataProvider(BaseIntradayDataProvider):
    """
    Default unconfigured intraday provider adapter.
    Explicitly refuses to fabricate intraday data when no licensed live feed is active.
    """

    def __init__(self, provider_name: str = "UNCONFIGURED"):
        self._provider_name = provider_name

    def is_authorized(self) -> bool:
        return False

    def get_provider_name(self) -> str:
        return self._provider_name

    def get_intraday_candles(
        self,
        symbol: str,
        interval_minutes: int = 5,
        trading_date: Optional[date] = None
    ) -> pd.DataFrame:
        raise PermissionError(
            f"No authorized live market data provider configured for '{self._provider_name}'. "
            "Real-time intraday analysis requires an active, authorized exchange data vendor connection. "
            "EOD historical OHLCV data will not be fabricated or misrepresented as live intraday signals."
        )

    def get_live_quote(self, symbol: str) -> Dict[str, Any]:
        return {
            "symbol": symbol,
            "status": "UNAUTHORIZED",
            "message": "Live intraday quote stream is inactive. Please configure an authorized data provider."
        }

    def get_market_depth(self, symbol: str) -> Dict[str, Any]:
        return {
            "symbol": symbol,
            "status": "UNAUTHORIZED",
            "message": "Market depth is unavailable without an authorized Level-2 market data subscription."
        }

