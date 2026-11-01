from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, ForeignKey, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from app.core.database import Base


class TechnicalIndicator(Base):
    __tablename__ = "technical_indicators"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)

    # Moving averages
    ema_9 = Column(Numeric(14, 4), nullable=True)
    ema_20 = Column(Numeric(14, 4), nullable=True)
    ema_50 = Column(Numeric(14, 4), nullable=True)
    ema_100 = Column(Numeric(14, 4), nullable=True)
    ema_200 = Column(Numeric(14, 4), nullable=True)
    sma_20 = Column(Numeric(14, 4), nullable=True)
    sma_50 = Column(Numeric(14, 4), nullable=True)
    sma_200 = Column(Numeric(14, 4), nullable=True)

    # Momentum
    rsi_14 = Column(Numeric(10, 4), nullable=True)
    macd = Column(Numeric(14, 4), nullable=True)
    macd_signal = Column(Numeric(14, 4), nullable=True)
    macd_hist = Column(Numeric(14, 4), nullable=True)
    roc_10 = Column(Numeric(10, 4), nullable=True)
    adx_14 = Column(Numeric(10, 4), nullable=True)
    plus_di_14 = Column(Numeric(10, 4), nullable=True)
    minus_di_14 = Column(Numeric(10, 4), nullable=True)

    # Volatility
    atr_14 = Column(Numeric(14, 4), nullable=True)
    atr_pct = Column(Numeric(10, 4), nullable=True)
    bb_upper = Column(Numeric(14, 4), nullable=True)
    bb_middle = Column(Numeric(14, 4), nullable=True)
    bb_lower = Column(Numeric(14, 4), nullable=True)
    bb_width = Column(Numeric(10, 4), nullable=True)
    hist_volatility_20 = Column(Numeric(10, 4), nullable=True)

    # Structural price levels (Computed excluding current day)
    high_5d = Column(Numeric(14, 4), nullable=True)
    low_5d = Column(Numeric(14, 4), nullable=True)
    high_10d = Column(Numeric(14, 4), nullable=True)
    low_10d = Column(Numeric(14, 4), nullable=True)
    high_20d = Column(Numeric(14, 4), nullable=True)
    low_20d = Column(Numeric(14, 4), nullable=True)
    high_50d = Column(Numeric(14, 4), nullable=True)
    low_50d = Column(Numeric(14, 4), nullable=True)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_indicator_symbol_date"),
        Index("idx_ind_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="indicators")
