from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, DateTime, ForeignKey, UniqueConstraint, Index, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


class StockPrice(Base):
    __tablename__ = "stock_prices"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)
    open = Column(Numeric(14, 4), nullable=False)
    high = Column(Numeric(14, 4), nullable=False)
    low = Column(Numeric(14, 4), nullable=False)
    close = Column(Numeric(14, 4), nullable=False)
    adj_close = Column(Numeric(14, 4), nullable=True)
    volume = Column(BigInteger, nullable=False)
    traded_value = Column(Numeric(18, 2), nullable=True)  # In INR
    data_source = Column(String(50), default="yfinance", nullable=False)
    quality_status = Column(String(30), default="CLEAN", nullable=False)  # CLEAN, ZERO_VOLUME, OUTLIER_SPIKE, OHLC_INVALID
    retrieved_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_symbol_trading_date"),
        Index("idx_prices_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="prices")


class DataIngestionLog(Base):
    __tablename__ = "data_ingestion_logs"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    job_type = Column(String(50), nullable=False)  # UNIVERSE_SYNC, PRICE_SYNC, CALCULATION
    status = Column(String(20), nullable=False)  # SUCCESS, FAILED, PARTIAL
    symbols_processed = Column(Integer, default=0)
    records_inserted = Column(Integer, default=0)
    errors = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
