from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, DateTime, Boolean, ForeignKey, UniqueConstraint, Index, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.core.database import Base


class TechnicalScore(Base):
    __tablename__ = "technical_scores"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)
    strategy_type = Column(String(50), default="SWING", nullable=False)  # SWING, TREND_FOLLOWING, MOMENTUM_BREAKOUT, VOLUME_EXPANSION

    trend_score = Column(Numeric(6, 2), nullable=False)
    momentum_score = Column(Numeric(6, 2), nullable=False)
    volume_score = Column(Numeric(6, 2), nullable=False)
    liquidity_score = Column(Numeric(6, 2), nullable=False)
    breakout_score = Column(Numeric(6, 2), nullable=False)
    volatility_suitability_score = Column(Numeric(6, 2), nullable=False)
    technical_opportunity_score = Column(Numeric(6, 2), nullable=False)
    data_confidence_score = Column(Numeric(6, 2), nullable=False)
    risk_score = Column(Numeric(6, 2), nullable=False)

    score_breakdown = Column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", "strategy_type", name="uq_score_symbol_date_strat"),
        Index("idx_score_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="scores")


class TechnicalStrategyConfig(Base):
    __tablename__ = "technical_strategy_config"

    id = Column(Integer, primary_key=True, autoincrement=True)
    strategy_name = Column(String(50), unique=True, nullable=False)
    description = Column(String(255), nullable=True)
    is_enabled = Column(Boolean, default=True, nullable=False)
    weights = Column(JSON, nullable=False)
    thresholds = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
