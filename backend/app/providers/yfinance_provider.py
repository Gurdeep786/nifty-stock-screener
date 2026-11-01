import time
import pandas as pd
import yfinance as yf
from typing import List, Dict, Any, Optional
from app.providers.base import BaseMarketDataProvider
from app.core.logging import logger


class YFinanceProvider(BaseMarketDataProvider):
    """Fetches daily historical OHLCV data using yfinance for NSE stocks."""

    def __init__(self, suffix: str = ".NS"):
        self.suffix = suffix

    def _format_ticker(self, symbol: str) -> str:
        s = symbol.strip().upper()
        if not s.endswith(self.suffix):
            return f"{s}{self.suffix}"
        return s

    def get_universe(self, index_name: str = "NIFTY 500") -> List[Dict[str, Any]]:
        raise NotImplementedError("Use NSEConstituentProvider for universe constituents.")

    def get_historical_ohlcv(
        self,
        symbol: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        period: Optional[str] = "2y",
        max_retries: int = 3
    ) -> pd.DataFrame:
        """
        Downloads historical daily OHLCV candles from Yahoo Finance.
        Returns a standardized DataFrame indexed by Date with columns:
        ['Date', 'Open', 'High', 'Low', 'Close', 'Adj Close', 'Volume']
        """
        ticker_str = self._format_ticker(symbol)
        ticker = yf.Ticker(ticker_str)

        for attempt in range(1, max_retries + 1):
            try:
                if start_date and end_date:
                    df = ticker.history(start=start_date, end=end_date, interval="1d", auto_adjust=False)
                else:
                    df = ticker.history(period=period, interval="1d", auto_adjust=False)

                if df.empty:
                    logger.warning(f"No OHLCV data returned for {ticker_str} (attempt {attempt}/{max_retries})")
                    if attempt < max_retries:
                        time.sleep(1)
                        continue
                    return pd.DataFrame()

                # Clean up columns and index
                df = df.reset_index()
                # Ensure Date is date only (no tz offset distorting daily candle boundaries)
                if "Date" in df.columns:
                    df["Date"] = pd.to_datetime(df["Date"]).dt.tz_localize(None).dt.date

                # Standardize column names
                rename_map = {
                    "Open": "Open",
                    "High": "High",
                    "Low": "Low",
                    "Close": "Close",
                    "Adj Close": "Adj Close",
                    "Volume": "Volume"
                }
                # Handle cases where Adj Close is missing
                if "Adj Close" not in df.columns and "Close" in df.columns:
                    df["Adj Close"] = df["Close"]

                keep_cols = ["Date", "Open", "High", "Low", "Close", "Adj Close", "Volume"]
                df = df[[c for c in keep_cols if c in df.columns]]
                return df

            except Exception as e:
                logger.error(f"Error fetching data for {ticker_str} on attempt {attempt}: {e}")
                if attempt < max_retries:
                    time.sleep(1.5)
                else:
                    return pd.DataFrame()

        return pd.DataFrame()

    def validate_symbol(self, symbol: str) -> bool:
        ticker_str = self._format_ticker(symbol)
        try:
            t = yf.Ticker(ticker_str)
            hist = t.history(period="5d")
            return not hist.empty
        except Exception:
            return False

