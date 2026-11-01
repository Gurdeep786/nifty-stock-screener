from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.repositories.stock_repo import StockRepository
from app.providers.nse_provider import NSEConstituentProvider
from app.core.logging import logger


class UniverseService:
    """Orchestrates stock universe management and historical constituent updates."""

    def __init__(self, db: Session, constituent_provider: Optional[NSEConstituentProvider] = None):
        self.db = db
        self.stock_repo = StockRepository(db)
        self.provider = constituent_provider or NSEConstituentProvider()

    def sync_nifty500_universe(self) -> Dict[str, Any]:
        """Loads and updates active NIFTY 500 constituents in the database."""
        logger.info("Starting NIFTY 500 universe synchronization...")
        constituents = self.provider.get_universe(index_name="NIFTY 500")
        stats = self.stock_repo.sync_universe(constituents, index_name="NIFTY 500")
        logger.info(f"Universe synchronization completed successfully: {stats}")
        return stats

    def get_universe_stocks(self, is_active: Optional[bool] = True) -> List[Dict[str, Any]]:
        stocks = self.stock_repo.list_stocks(is_active=is_active)
        return [{
            "symbol": s.symbol,
            "company_name": s.company_name,
            "isin": s.isin,
            "sector": s.sector.name if s.sector else None,
            "industry": s.industry,
            "exchange": s.exchange,
            "is_active": s.is_active,
            "status": s.status,
            "data_status": s.data_status
        } for s in stocks]

