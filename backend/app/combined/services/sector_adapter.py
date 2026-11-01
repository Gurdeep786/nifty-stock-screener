from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
from datetime import date


class BaseSectorAnalysisAdapter(ABC):
    """Abstract interface for Sector Analysis (Part 5) integration."""

    @abstractmethod
    def is_available(self) -> bool:
        """Indicates whether Sector Analysis module is active and available."""
        pass

    @abstractmethod
    def get_sector_evaluation(
        self,
        symbol: str,
        sector: Optional[str] = None,
        as_of_date: Optional[date] = None
    ) -> Dict[str, Any]:
        """Returns sector opportunity score, sector momentum, and relative sector strength."""
        pass


class NullSectorAnalysisAdapter(BaseSectorAnalysisAdapter):
    """
    Default adapter when Sector Analysis (Part 5) is intentionally deferred.
    Never fabricates neutral or positive scores. Returns NOT_AVAILABLE cleanly.
    """

    def is_available(self) -> bool:
        return False

    def get_sector_evaluation(
        self,
        symbol: str,
        sector: Optional[str] = None,
        as_of_date: Optional[date] = None
    ) -> Dict[str, Any]:
        return {
            "is_available": False,
            "status": "NOT_AVAILABLE",
            "sector_name": sector,
            "sector_score": None,
            "sector_rank": None,
            "relative_strength": None,
            "sector_flow_status": None,
            "note": "Sector Analysis (Part 5) is deferred. Module integration interface is ready."
        }

