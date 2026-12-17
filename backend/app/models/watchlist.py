from sqlalchemy import Column, String, Integer, BigInteger, Numeric, DateTime, Boolean, JSON, Text
from datetime import datetime, timezone
from app.core.database import Base


class WatchlistItem(Base):
    """Saved stocks from technical/custom swing scans for Watchlist & Google Sheet sync."""
    __tablename__ = "watchlist_items"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), unique=True, nullable=False, index=True)
    company_name = Column(String(255), nullable=True)
    sector = Column(String(100), nullable=True)

    saved_price = Column(Numeric(12, 2), nullable=True)
    day_change_pct = Column(Numeric(8, 2), nullable=True)
    perf_1m_pct = Column(Numeric(8, 2), nullable=True)
    perf_3m_pct = Column(Numeric(8, 2), nullable=True)
    rs_score = Column(Numeric(6, 2), nullable=True)
    rvol_30d = Column(Numeric(8, 2), nullable=True)
    turnover_cr = Column(Numeric(12, 2), nullable=True)
    vcp_score = Column(Numeric(6, 2), nullable=True)
    purple_dots_4m = Column(Integer, default=0)
    last_bar_range_pct = Column(Numeric(8, 2), nullable=True)

    entry_signals = Column(JSON, nullable=True)
    scan_source = Column(String(120), default="Custom Swing Scan", nullable=False)
    notes = Column(Text, nullable=True)

    google_sheet_synced = Column(Boolean, default=False, nullable=False)
    google_sheet_synced_at = Column(DateTime(timezone=True), nullable=True)

    saved_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)


class WatchlistSheetConfig(Base):
    """Stores user's linked Google Sheet URL and Apps Script Webhook URL."""
    __tablename__ = "watchlist_sheet_config"

    id = Column(Integer, primary_key=True, autoincrement=True)
    sheet_url = Column(String(500), nullable=True)
    webhook_url = Column(String(500), nullable=True)
    auto_sync_enabled = Column(Boolean, default=True, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
