from abc import ABC, abstractmethod
from typing import List, Dict, Any
from datetime import datetime


class BaseNewsProvider(ABC):
    @property
    @abstractmethod
    def provider_id(self) -> str:
        """Unique machine-readable source identifier."""
        pass

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Human-readable provider name."""
        pass

    @property
    @abstractmethod
    def source_type(self) -> str:
        """REGULATORY, FINANCIAL_MEDIA, OFFICIAL_DISCLOSURE, GLOBAL_MACRO."""
        pass

    @property
    @abstractmethod
    def reliability_score(self) -> float:
        """Baseline reliability score (0-100)."""
        pass

    @abstractmethod
    def fetch_articles(self, limit: int = 50) -> List[Dict[str, Any]]:
        """
        Fetches and returns raw article objects:
        {
            "headline": str,
            "summary": str,
            "content": str,
            "source_url": str,
            "author": str,
            "published_at": datetime,
            "raw_category": str,
            "source_id": str
        }
        """
        pass

