from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


class Sector(Base):
    __tablename__ = "sectors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    stocks = relationship("Stock", back_populates="sector")


class Stock(Base):
    __tablename__ = "stocks"

    symbol = Column(String(30), primary_key=True, index=True)
    isin = Column(String(12), unique=True, nullable=True, index=True)
    company_name = Column(String(255), nullable=False)
    sector_id = Column(Integer, ForeignKey("sectors.id"), nullable=True)
    industry = Column(String(100), nullable=True)
    exchange = Column(String(10), default="NSE", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    status = Column(String(20), default="ACTIVE", nullable=False)  # ACTIVE, SUSPENDED, DELISTED
    data_status = Column(String(20), default="PENDING", nullable=False)  # SYNCED, PENDING, INSUFFICIENT_DATA
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    sector = relationship("Sector", back_populates="stocks")
    prices = relationship("StockPrice", back_populates="stock", cascade="all, delete-orphan")
    indicators = relationship("TechnicalIndicator", back_populates="stock", cascade="all, delete-orphan")
    volume_analysis = relationship("VolumeAnalysis", back_populates="stock", cascade="all, delete-orphan")
    liquidity_analysis = relationship("LiquidityAnalysis", back_populates="stock", cascade="all, delete-orphan")
    signals = relationship("TechnicalSignal", back_populates="stock", cascade="all, delete-orphan")
    scores = relationship("TechnicalScore", back_populates="stock", cascade="all, delete-orphan")


class StockUniverseHistory(Base):
    __tablename__ = "stock_universe_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    index_name = Column(String(50), default="NIFTY 500", nullable=False)
    action = Column(String(20), nullable=False)  # ADDED, REMOVED, REBALANCED
    effective_date = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    reason = Column(String(255), nullable=True)

    __table_args__ = (
        Index("idx_univ_symbol_index", "symbol", "index_name", "effective_date"),
    )

