from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean, ForeignKey, Index, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


class ScreeningRun(Base):
    __tablename__ = "screening_runs"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    run_date = Column(Date, nullable=False, index=True)
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(20), default="RUNNING", nullable=False)  # RUNNING, COMPLETED, FAILED
    total_scanned = Column(Integer, default=0)
    total_selected = Column(Integer, default=0)
    total_rejected = Column(Integer, default=0)
    parameters = Column(JSON, nullable=True)

    results = relationship("ScreeningResult", back_populates="run", cascade="all, delete-orphan")


class ScreeningResult(Base):
    __tablename__ = "screening_results"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    run_id = Column(BigInteger, ForeignKey("screening_runs.id"), nullable=False, index=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)
    strategy_type = Column(String(50), nullable=False)
    rank_category = Column(String(50), nullable=False)  # BULLISH_TREND, BEARISH_TREND, MOMENTUM_BREAKOUT, VOLUME_EXPANSION, SWING
    rank_position = Column(Integer, nullable=True)

    final_score = Column(Numeric(6, 2), nullable=False)
    confidence_score = Column(Numeric(6, 2), nullable=False)
    risk_score = Column(Numeric(6, 2), nullable=False)

    is_selected = Column(Boolean, default=True, nullable=False)
    rejection_reason = Column(String(255), nullable=True)
    selection_evidence = Column(JSON, nullable=True)
    technical_snapshot = Column(JSON, nullable=True)

    run = relationship("ScreeningRun", back_populates="results")
