from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, Boolean, ForeignKey, UniqueConstraint, Index, JSON
from sqlalchemy.orm import relationship
from app.core.database import Base


class TechnicalSignal(Base):
    __tablename__ = "technical_signals"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)

    # Trend detection
    trend_state = Column(String(40), nullable=True)
    # STRONG_BULLISH, BULLISH, EARLY_BULLISH, SIDEWAYS, EARLY_BEARISH, BEARISH, STRONG_BEARISH
    trend_strength = Column(Numeric(10, 4), nullable=True)
    ema_alignment = Column(String(50), nullable=True)
    ema_20_slope = Column(Numeric(10, 4), nullable=True)

    # Breakout detection
    breakout_state = Column(String(40), nullable=True)
    # APPROACHING, BREAKOUT_CANDIDATE, CONFIRMED_BREAKOUT, FAILED_BREAKOUT, BREAKDOWN_CANDIDATE, CONFIRMED_BREAKDOWN
    breakout_level = Column(Numeric(14, 4), nullable=True)
    breakdown_level = Column(Numeric(14, 4), nullable=True)
    distance_to_breakout_pct = Column(Numeric(10, 4), nullable=True)
    atr_adjusted_breakout_distance = Column(Numeric(10, 4), nullable=True)
    breakout_volume_confirmed = Column(Boolean, default=False)

    # Price-volume state
    price_volume_pattern = Column(String(50), nullable=True)
    evidence = Column(JSON, nullable=True)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_sig_symbol_date"),
        Index("idx_sig_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="signals")
