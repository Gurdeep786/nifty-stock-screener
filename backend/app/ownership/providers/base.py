from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from datetime import date


class BaseOwnershipDataProvider(ABC):
    @property
    @abstractmethod
    def provider_name(self) -> str:
        pass

    @abstractmethod
    def get_shareholding_patterns(self, symbol: str) -> List[Dict[str, Any]]:
        """
        Returns list of quarterly shareholding patterns:
        [
            {
                "period": "Q2FY25",
                "filing_date": date(2024, 9, 30),
                "promoter_holding": 50.45,
                "fii_holding": 22.10,
                "dii_holding": 15.30,
                "mutual_funds_holding": 9.20,
                "insurance_holding": 4.10,
                "banks_fi_holding": 0.80,
                "government_holding": 0.20,
                "public_holding": 12.05,
                "others_holding": 0.00,
                "promoter_pledged_pct": 0.00,
                "promoter_pledged_total_pct": 0.00,
                "total_foreign_investors_count": 1850,
                "total_dii_count": 820
            },
            ...
        ]
        """
        pass

    @abstractmethod
    def get_disclosed_shareholders(self, symbol: str, period: str) -> List[Dict[str, Any]]:
        """
        Returns identifiable institutional shareholders with >= 1% disclosed holdings.
        """
        pass

    @abstractmethod
    def get_daily_exchange_cash_flows(self, limit_days: int = 30) -> List[Dict[str, Any]]:
        """
        Returns market-wide daily FII and DII cash market gross and net flows in INR Crores.
        """
        pass

