from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from app.models.stock import Stock, Sector, StockUniverseHistory
from app.core.logging import logger


class StockRepository:
    """Repository handling persistence and queries for Stock Universe."""

    def __init__(self, db: Session):
        self.db = db

    def get_or_create_sector(self, sector_name: Optional[str]) -> Optional[Sector]:
        if not sector_name:
            return None
        sector = self.db.query(Sector).filter(Sector.name == sector_name).first()
        if not sector:
            sector = Sector(name=sector_name)
            self.db.add(sector)
            self.db.flush()
        return sector

    def get_stock(self, symbol: str) -> Optional[Stock]:
        return self.db.query(Stock).filter(Stock.symbol == symbol.upper()).first()

    def list_stocks(self, is_active: Optional[bool] = None, sector_id: Optional[int] = None) -> List[Stock]:
        query = self.db.query(Stock)
        if is_active is not None:
            query = query.filter(Stock.is_active == is_active)
        if sector_id is not None:
            query = query.filter(Stock.sector_id == sector_id)
        return query.order_by(Stock.symbol).all()

    def sync_universe(self, constituents: List[Dict[str, Any]], index_name: str = "NIFTY 500") -> Dict[str, int]:
        """
        Synchronizes constituent list:
        - Inserts new constituents
        - Updates metadata
        - Flags removed constituents
        - Records history in StockUniverseHistory
        """
        incoming_symbols = {c["symbol"].upper(): c for c in constituents}
        existing_stocks = {s.symbol: s for s in self.db.query(Stock).all()}

        added_count = 0
        updated_count = 0
        removed_count = 0

        # Process additions and updates
        for symbol, data in incoming_symbols.items():
            sector = self.get_or_create_sector(data.get("sector"))
            if symbol not in existing_stocks:
                new_stock = Stock(
                    symbol=symbol,
                    company_name=data.get("company_name", symbol),
                    isin=data.get("isin"),
                    sector_id=sector.id if sector else None,
                    industry=data.get("industry"),
                    exchange=data.get("exchange", "NSE"),
                    is_active=True,
                    status="ACTIVE",
                    data_status="PENDING"
                )
                self.db.add(new_stock)
                # Record history
                history = StockUniverseHistory(
                    symbol=symbol,
                    index_name=index_name,
                    action="ADDED",
                    effective_date=datetime.now(timezone.utc),
                    reason="Initial constituent sync / addition"
                )
                self.db.add(history)
                added_count += 1
            else:
                stock = existing_stocks[symbol]
                # If it was inactive, reactivate it
                if not stock.is_active:
                    stock.is_active = True
                    stock.status = "ACTIVE"
                    history = StockUniverseHistory(
                        symbol=symbol,
                        index_name=index_name,
                        action="RE-ADDED",
                        effective_date=datetime.now(timezone.utc),
                        reason="Re-added to index"
                    )
                    self.db.add(history)
                # Update details
                stock.company_name = data.get("company_name", stock.company_name)
                if data.get("isin"):
                    stock.isin = data.get("isin")
                if sector:
                    stock.sector_id = sector.id
                if data.get("industry"):
                    stock.industry = data.get("industry")
                updated_count += 1

        # Check for removals (stocks previously in index but absent in new constituent list)
        for symbol, stock in existing_stocks.items():
            if symbol not in incoming_symbols and stock.is_active:
                stock.is_active = False
                stock.status = "REMOVED"
                history = StockUniverseHistory(
                    symbol=symbol,
                    index_name=index_name,
                    action="REMOVED",
                    effective_date=datetime.now(timezone.utc),
                    reason="Excluded from latest index rebalance"
                )
                self.db.add(history)
                removed_count += 1

        self.db.commit()
        logger.info(f"Universe sync complete: {added_count} added, {updated_count} active/updated, {removed_count} removed.")
        return {
            "added": added_count,
            "updated": updated_count,
            "removed": removed_count,
            "total_active": len(incoming_symbols)
        }

