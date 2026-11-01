from sqlalchemy import Column, String, Integer, BigInteger, Numeric, Date, Boolean, ForeignKey, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from app.core.database import Base


class VolumeAnalysis(Base):
    __tablename__ = "volume_analysis"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)

    # Volume baselines (Calculated excluding current candle)
    vol_sma_5 = Column(Numeric(18, 2), nullable=True)
    vol_sma_10 = Column(Numeric(18, 2), nullable=True)
    vol_sma_20 = Column(Numeric(18, 2), nullable=True)
    vol_sma_50 = Column(Numeric(18, 2), nullable=True)
    vol_sma_60 = Column(Numeric(18, 2), nullable=True)
    vol_median_20 = Column(Numeric(18, 2), nullable=True)
    vol_std_20 = Column(Numeric(18, 2), nullable=True)

    # Relative volume
    rvol_5 = Column(Numeric(10, 4), nullable=True)
    rvol_20 = Column(Numeric(10, 4), nullable=True)
    rvol_50 = Column(Numeric(10, 4), nullable=True)

    # Percentiles & activity
    volume_percentile_60 = Column(Numeric(6, 2), nullable=True)
    activity_classification = Column(String(40), nullable=True)
    # EXTREMELY_LOW, BELOW_NORMAL, NORMAL, ABOVE_NORMAL, HIGH_UNUSUAL, EXTREMELY_UNUSUAL

    # Volume acceleration
    vol_accel_5_20 = Column(Numeric(10, 4), nullable=True)
    vol_accel_10_50 = Column(Numeric(10, 4), nullable=True)
    consecutive_expansion_days = Column(BigInteger, default=0)
    vol_expansion_bullish = Column(Boolean, default=False)
    vol_expansion_bearish = Column(Boolean, default=False)
    price_vol_relationship = Column(String(50), nullable=True)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_vol_symbol_date"),
        Index("idx_vol_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="volume_analysis")


class LiquidityAnalysis(Base):
    __tablename__ = "liquidity_analysis"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    symbol = Column(String(30), ForeignKey("stocks.symbol"), nullable=False, index=True)
    trading_date = Column(Date, nullable=False, index=True)

    avg_turnover_20d = Column(Numeric(18, 2), nullable=True)  # in INR
    avg_turnover_50d = Column(Numeric(18, 2), nullable=True)
    median_turnover_20d = Column(Numeric(18, 2), nullable=True)
    avg_share_volume_20d = Column(Numeric(18, 2), nullable=True)
    bid_ask_spread_bps = Column(Numeric(10, 4), nullable=True)
    market_depth_ratio = Column(Numeric(10, 4), nullable=True)
    estimated_slippage_bps = Column(Numeric(10, 4), nullable=True)
    delivery_pct = Column(Numeric(6, 2), nullable=True)
    liquidity_tier = Column(String(30), nullable=True)  # VERY_LOW, LOW, MODERATE, HIGH, VERY_HIGH
    meets_minimum_liquidity = Column(Boolean, default=True, nullable=False)

    __table_args__ = (
        UniqueConstraint("symbol", "trading_date", name="uq_liq_symbol_date"),
        Index("idx_liq_symbol_date", "symbol", "trading_date"),
    )

    stock = relationship("Stock", back_populates="liquidity_analysis")
