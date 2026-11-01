import io
import csv
import httpx
import pandas as pd
from typing import List, Dict, Any, Optional
from app.providers.base import BaseMarketDataProvider
from app.core.logging import logger
from app.core.config import settings

# Built-in representative seed for NIFTY 500 to guarantee deterministic offline resilience
BUILTIN_NIFTY_SEED = [
    {"symbol": "RELIANCE", "company_name": "Reliance Industries Ltd.", "isin": "INE002A01018", "sector": "Oil Gas & Consumable Fuels", "industry": "Refineries & Marketing"},
    {"symbol": "TCS", "company_name": "Tata Consultancy Services Ltd.", "isin": "INE467B01029", "sector": "Information Technology", "industry": "IT Enabled Services"},
    {"symbol": "HDFCBANK", "company_name": "HDFC Bank Ltd.", "isin": "INE040A01034", "sector": "Financial Services", "industry": "Private Sector Bank"},
    {"symbol": "INFY", "company_name": "Infosys Ltd.", "isin": "INE009A01021", "sector": "Information Technology", "industry": "Computers - Software"},
    {"symbol": "ICICIBANK", "company_name": "ICICI Bank Ltd.", "isin": "INE090A01021", "sector": "Financial Services", "industry": "Private Sector Bank"},
    {"symbol": "HINDUNILVR", "company_name": "Hindustan Unilever Ltd.", "isin": "INE030A01027", "sector": "Fast Moving Consumer Goods", "industry": "Diversified FMCG"},
    {"symbol": "ITC", "company_name": "ITC Ltd.", "isin": "INE154A01025", "sector": "Fast Moving Consumer Goods", "industry": "Cigarettes & Tobacco Products"},
    {"symbol": "SBIN", "company_name": "State Bank of India", "isin": "INE062A01020", "sector": "Financial Services", "industry": "Public Sector Bank"},
    {"symbol": "BHARTIARTL", "company_name": "Bharti Airtel Ltd.", "isin": "INE397D01024", "sector": "Telecommunication", "industry": "Telecom - Services"},
    {"symbol": "LICI", "company_name": "Life Insurance Corporation of India", "isin": "INE0J1Y01017", "sector": "Financial Services", "industry": "Life Insurance"},
    {"symbol": "LT", "company_name": "Larsen & Toubro Ltd.", "isin": "INE018A01030", "sector": "Construction", "industry": "Civil Construction"},
    {"symbol": "BAJFINANCE", "company_name": "Bajaj Finance Ltd.", "isin": "INE296A01024", "sector": "Financial Services", "industry": "Non Banking Financial Company (NBFC)"},
    {"symbol": "KOTAKBANK", "company_name": "Kotak Mahindra Bank Ltd.", "isin": "INE237A01028", "sector": "Financial Services", "industry": "Private Sector Bank"},
    {"symbol": "AXISBANK", "company_name": "Axis Bank Ltd.", "isin": "INE238A01034", "sector": "Financial Services", "industry": "Private Sector Bank"},
    {"symbol": "ASIANPAINT", "company_name": "Asian Paints Ltd.", "isin": "INE021A01026", "sector": "Consumer Durables", "industry": "Paints"},
    {"symbol": "MARUTI", "company_name": "Maruti Suzuki India Ltd.", "isin": "INE585B01010", "sector": "Automobile and Auto Components", "industry": "Passenger Cars & Utility Vehicles"},
    {"symbol": "SUNPHARMA", "company_name": "Sun Pharmaceutical Industries Ltd.", "isin": "INE044A01036", "sector": "Healthcare", "industry": "Pharmaceuticals"},
    {"symbol": "TITAN", "company_name": "Titan Company Ltd.", "isin": "INE280A01028", "sector": "Consumer Durables", "industry": "Gems Jewellery & Watches"},
    {"symbol": "TATAMOTORS", "company_name": "Tata Motors Ltd.", "isin": "INE155A01022", "sector": "Automobile and Auto Components", "industry": "Commercial Vehicles"},
    {"symbol": "NTPC", "company_name": "NTPC Ltd.", "isin": "INE733E01010", "sector": "Power", "industry": "Power Generation"},
    {"symbol": "ONGC", "company_name": "Oil & Natural Gas Corporation Ltd.", "isin": "INE213A01029", "sector": "Oil Gas & Consumable Fuels", "industry": "Oil Exploration & Production"},
    {"symbol": "POWERGRID", "company_name": "Power Grid Corporation of India Ltd.", "isin": "INE752E01010", "sector": "Power", "industry": "Power Transmission"},
    {"symbol": "TATASTEEL", "company_name": "Tata Steel Ltd.", "isin": "INE081A01020", "sector": "Metals & Mining", "industry": "Iron & Steel"},
    {"symbol": "ADANIENT", "company_name": "Adani Enterprises Ltd.", "isin": "INE423A01024", "sector": "Metals & Mining", "industry": "Trading - Minerals"},
    {"symbol": "ADANIPORTS", "company_name": "Adani Ports and Special Economic Zone Ltd.", "isin": "INE742F01042", "sector": "Services", "industry": "Port & Port Services"},
    {"symbol": "COALINDIA", "company_name": "Coal India Ltd.", "isin": "INE522F01014", "sector": "Oil Gas & Consumable Fuels", "industry": "Coal"},
    {"symbol": "WIPRO", "company_name": "Wipro Ltd.", "isin": "INE075A01034", "sector": "Information Technology", "industry": "Computers - Software"},
    {"symbol": "BAJAJFINSV", "company_name": "Bajaj Finserv Ltd.", "isin": "INE918I01026", "sector": "Financial Services", "industry": "Financial Institution"},
    {"symbol": "HCLTECH", "company_name": "HCL Technologies Ltd.", "isin": "INE860A01027", "sector": "Information Technology", "industry": "Computers - Software"},
    {"symbol": "M&M", "company_name": "Mahindra & Mahindra Ltd.", "isin": "INE101A01026", "sector": "Automobile and Auto Components", "industry": "Passenger Cars & Utility Vehicles"}
]


class NSEConstituentProvider(BaseMarketDataProvider):
    """Loads and synchronizes official NIFTY 500 index constituents."""

    def __init__(self, csv_url: Optional[str] = None):
        self.csv_url = csv_url or settings.NIFTY500_URL
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            "Referer": "https://www.nseindia.com"
        }

    def get_universe(self, index_name: str = "NIFTY 500") -> List[Dict[str, Any]]:
        """Fetch latest constituent list from NSE or fallback to seed."""
        try:
            logger.info(f"Attempting to fetch NIFTY 500 constituents from {self.csv_url}")
            with httpx.Client(timeout=10.0, follow_redirects=True, headers=self.headers) as client:
                resp = client.get(self.csv_url)
                if resp.status_code == 200 and "Company Name" in resp.text:
                    df = pd.read_csv(io.StringIO(resp.text))
                    constituents = []
                    for _, row in df.iterrows():
                        sym = str(row.get("Symbol", "")).strip().upper()
                        if sym:
                            constituents.append({
                                "symbol": sym,
                                "company_name": str(row.get("Company Name", sym)).strip(),
                                "isin": str(row.get("ISIN Code", "")).strip() or None,
                                "sector": str(row.get("Industry", "Unclassified")).strip(),
                                "industry": str(row.get("Industry", "Unclassified")).strip(),
                                "exchange": "NSE"
                            })
                    if len(constituents) >= 50:
                        logger.info(f"Successfully downloaded {len(constituents)} constituents from NSE.")
                        return constituents
        except Exception as e:
            logger.warning(f"Could not load constituents from NSE live URL ({e}). Utilizing robust seed.")

        logger.info(f"Returning {len(BUILTIN_NIFTY_SEED)} seed constituents.")
        return BUILTIN_NIFTY_SEED

    def get_historical_ohlcv(self, symbol: str, start_date: Optional[str] = None, end_date: Optional[str] = None, period: Optional[str] = "2y") -> pd.DataFrame:
        raise NotImplementedError("NSEConstituentProvider only manages universe constituents. Use YFinanceProvider for OHLCV.")

    def validate_symbol(self, symbol: str) -> bool:
        universe = self.get_universe()
        return any(item["symbol"] == symbol.upper() for item in universe)

