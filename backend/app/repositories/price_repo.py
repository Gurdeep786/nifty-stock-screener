import pandas as pd
from datetime import date, datetime, timezone
from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc, and_
from app.models.price import StockPrice, DataIngestionLog
from app.models.stock import Stock
from app.core.logging import logger


class PriceRepository:
    """Repository handling persistence and queries for Stock Prices."""

    def __init__(self, db: Session):
        self.db = db

    def save_prices(
        self,
        symbol: str,
        df: pd.DataFrame,
        data_source: str = "yfinance"
    ) -> int:
        """
        Persists clean OHLCV records into stock_prices.
        Prevents duplicate records for the same symbol & date.
        Updates Stock.data_status.
        Returns the number of newly inserted records.
        """
        if df.empty:
            return 0

        # Query existing dates for this symbol to avoid duplicates
        existing_dates = set(
            d[0] for d in self.db.query(StockPrice.trading_date).filter(StockPrice.symbol == symbol).all()
        )

        new_records = []
        for _, row in df.iterrows():
            d = row["Date"]
            if isinstance(d, datetime):
                d = d.date()
            elif isinstance(d, str):
                d = datetime.strptime(d[:10], "%Y-%m-%d").date()

            if d in existing_dates:
                continue

            price = StockPrice(
                symbol=symbol,
                trading_date=d,
                open=float(row["Open"]),
                high=float(row["High"]),
                low=float(row["Low"]),
                close=float(row["Close"]),
                adj_close=float(row.get("Adj_Close", row["Close"])),
                volume=int(row["Volume"]),
                traded_value=float(row.get("Traded_Value", 0.0)),
                data_source=data_source,
                quality_status=str(row.get("Quality_Status", "CLEAN")),
                retrieved_at=datetime.now(timezone.utc)
            )
            new_records.append(price)

        if new_records:
            try:
                self.db.add_all(new_records)
                # Update stock data status
                stock = self.db.query(Stock).filter(Stock.symbol == symbol).first()
                if stock:
                    stock.data_status = "SYNCED"
                    stock.updated_at = datetime.now(timezone.utc)
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise

        return len(new_records)

    def get_price_history(
        self,
        symbol: str,
        limit: Optional[int] = None,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None
    ) -> pd.DataFrame:
        """
        Fetches historical price records as a chronological DataFrame.
        """
        query = self.db.query(StockPrice).filter(StockPrice.symbol == symbol)
        if from_date:
            query = query.filter(StockPrice.trading_date >= from_date)
        if to_date:
            query = query.filter(StockPrice.trading_date <= to_date)

        if limit:
            # Query the latest N sessions using descending index and reverse for O(limit) efficiency
            records = query.order_by(desc(StockPrice.trading_date)).limit(limit).all()
            records.reverse()
        else:
            records = query.order_by(StockPrice.trading_date.asc()).all()

        if not records:
            return pd.DataFrame()

        data = [{
            "Date": r.trading_date,
            "Open": float(r.open),
            "High": float(r.high),
            "Low": float(r.low),
            "Close": float(r.close),
            "Adj Close": float(r.adj_close) if r.adj_close is not None else float(r.close),
            "Volume": int(r.volume),
            "Traded_Value": float(r.traded_value) if r.traded_value is not None else float(r.close * r.volume),
            "Quality_Status": r.quality_status
        } for r in records]

        return pd.DataFrame(data)

    def get_latest_price(self, symbol: str) -> Optional[StockPrice]:
        return self.db.query(StockPrice).filter(
            StockPrice.symbol == symbol
        ).order_by(desc(StockPrice.trading_date)).first()

    def get_max_trading_date(self) -> Optional[date]:
        from sqlalchemy import func
        return self.db.query(func.max(StockPrice.trading_date)).scalar()

    def log_ingestion(
        self,
        job_type: str,
        status: str,
        symbols_processed: int,
        records_inserted: int,
        errors: Optional[str] = None
    ) -> DataIngestionLog:
        log = DataIngestionLog(
            job_type=job_type,
            status=status,
            symbols_processed=symbols_processed,
            records_inserted=records_inserted,
            errors=errors,
            completed_at=datetime.now(timezone.utc)
        )
        try:
            self.db.add(log)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return log
