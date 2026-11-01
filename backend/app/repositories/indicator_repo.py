import pandas as pd
from datetime import date
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.indicator import TechnicalIndicator
from app.models.volume_liquidity import VolumeAnalysis, LiquidityAnalysis


class IndicatorRepository:
    """Repository handling persistence and queries for technical indicators and volume/liquidity metrics."""

    def __init__(self, db: Session):
        self.db = db

    def save_indicators(self, symbol: str, df: pd.DataFrame) -> int:
        """Saves calculated technical indicators into technical_indicators table."""
        if df.empty:
            return 0

        existing_dates = set(
            d[0] for d in self.db.query(TechnicalIndicator.trading_date).filter(TechnicalIndicator.symbol == symbol).all()
        )

        records = []
        for _, row in df.iterrows():
            d = row["Date"]
            if d in existing_dates:
                continue

            ind = TechnicalIndicator(
                symbol=symbol,
                trading_date=d,
                ema_9=row.get("ema_9"),
                ema_20=row.get("ema_20"),
                ema_50=row.get("ema_50"),
                ema_100=row.get("ema_100"),
                ema_200=row.get("ema_200"),
                sma_20=row.get("sma_20"),
                sma_50=row.get("sma_50"),
                sma_200=row.get("sma_200"),
                rsi_14=row.get("rsi_14"),
                macd=row.get("macd"),
                macd_signal=row.get("macd_signal"),
                macd_hist=row.get("macd_hist"),
                roc_10=row.get("roc_10"),
                adx_14=row.get("adx_14"),
                plus_di_14=row.get("plus_di_14"),
                minus_di_14=row.get("minus_di_14"),
                atr_14=row.get("atr_14"),
                atr_pct=row.get("atr_pct"),
                bb_upper=row.get("bb_upper"),
                bb_middle=row.get("bb_middle"),
                bb_lower=row.get("bb_lower"),
                bb_width=row.get("bb_width"),
                hist_volatility_20=row.get("hist_volatility_20"),
                high_5d=row.get("high_5d"),
                low_5d=row.get("low_5d"),
                high_10d=row.get("high_10d"),
                low_10d=row.get("low_10d"),
                high_20d=row.get("high_20d"),
                low_20d=row.get("low_20d"),
                high_50d=row.get("high_50d"),
                low_50d=row.get("low_50d"),
            )
            records.append(ind)

        if records:
            try:
                self.db.add_all(records)
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise

        return len(records)

    def save_volume_analysis(self, symbol: str, df: pd.DataFrame) -> int:
        """Saves calculated adaptive volume metrics into volume_analysis table."""
        if df.empty:
            return 0

        existing_dates = set(
            d[0] for d in self.db.query(VolumeAnalysis.trading_date).filter(VolumeAnalysis.symbol == symbol).all()
        )

        records = []
        for _, row in df.iterrows():
            d = row["Date"]
            if d in existing_dates:
                continue

            va = VolumeAnalysis(
                symbol=symbol,
                trading_date=d,
                vol_sma_5=row.get("vol_sma_5"),
                vol_sma_10=row.get("vol_sma_10"),
                vol_sma_20=row.get("vol_sma_20"),
                vol_sma_50=row.get("vol_sma_50"),
                vol_sma_60=row.get("vol_sma_60"),
                vol_median_20=row.get("vol_median_20"),
                vol_std_20=row.get("vol_std_20"),
                rvol_5=row.get("rvol_5"),
                rvol_20=row.get("rvol_20"),
                rvol_50=row.get("rvol_50"),
                volume_percentile_60=row.get("volume_percentile_60"),
                activity_classification=row.get("activity_classification"),
                vol_accel_5_20=row.get("vol_accel_5_20"),
                vol_accel_10_50=row.get("vol_accel_10_50"),
                consecutive_expansion_days=row.get("consecutive_expansion_days", 0),
                vol_expansion_bullish=bool(row.get("vol_expansion_bullish", False)),
                vol_expansion_bearish=bool(row.get("vol_expansion_bearish", False)),
                price_vol_relationship=row.get("price_vol_relationship"),
            )
            records.append(va)

        if records:
            try:
                self.db.add_all(records)
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise

        return len(records)

    def save_liquidity_analysis(self, symbol: str, df: pd.DataFrame) -> int:
        """Saves calculated liquidity metrics into liquidity_analysis table."""
        if df.empty:
            return 0

        existing_dates = set(
            d[0] for d in self.db.query(LiquidityAnalysis.trading_date).filter(LiquidityAnalysis.symbol == symbol).all()
        )

        records = []
        for _, row in df.iterrows():
            d = row["Date"]
            if d in existing_dates:
                continue

            la = LiquidityAnalysis(
                symbol=symbol,
                trading_date=d,
                avg_turnover_20d=row.get("avg_turnover_20d"),
                avg_turnover_50d=row.get("avg_turnover_50d"),
                median_turnover_20d=row.get("median_turnover_20d"),
                avg_share_volume_20d=row.get("avg_share_volume_20d"),
                bid_ask_spread_bps=row.get("bid_ask_spread_bps"),
                market_depth_ratio=row.get("market_depth_ratio"),
                estimated_slippage_bps=row.get("estimated_slippage_bps"),
                delivery_pct=row.get("delivery_pct"),
                liquidity_tier=row.get("liquidity_tier"),
                meets_minimum_liquidity=bool(row.get("meets_minimum_liquidity", True)),
            )
            records.append(la)

        if records:
            try:
                self.db.add_all(records)
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise

        return len(records)

    def get_latest_indicators(self, symbol: str, as_of_date: Optional[date] = None) -> Optional[TechnicalIndicator]:
        query = self.db.query(TechnicalIndicator).filter(TechnicalIndicator.symbol == symbol)
        if as_of_date is not None:
            query = query.filter(TechnicalIndicator.trading_date <= as_of_date)
        return query.order_by(desc(TechnicalIndicator.trading_date)).first()

    def get_indicators_for_date(self, symbol: str, trading_date: date) -> Optional[TechnicalIndicator]:
        return self.db.query(TechnicalIndicator).filter(
            TechnicalIndicator.symbol == symbol,
            TechnicalIndicator.trading_date == trading_date
        ).first()

    def get_recent_indicators(
        self,
        symbol: str,
        limit: int = 2,
        to_date: Optional[date] = None
    ) -> List[TechnicalIndicator]:
        query = self.db.query(TechnicalIndicator).filter(TechnicalIndicator.symbol == symbol)
        if to_date is not None:
            query = query.filter(TechnicalIndicator.trading_date <= to_date)
        return query.order_by(desc(TechnicalIndicator.trading_date)).limit(limit).all()

    def get_latest_volume_analysis(self, symbol: str, as_of_date: Optional[date] = None) -> Optional[VolumeAnalysis]:
        query = self.db.query(VolumeAnalysis).filter(VolumeAnalysis.symbol == symbol)
        if as_of_date is not None:
            query = query.filter(VolumeAnalysis.trading_date <= as_of_date)
        return query.order_by(desc(VolumeAnalysis.trading_date)).first()

    def get_volume_analysis_for_date(self, symbol: str, trading_date: date) -> Optional[VolumeAnalysis]:
        return self.db.query(VolumeAnalysis).filter(
            VolumeAnalysis.symbol == symbol,
            VolumeAnalysis.trading_date == trading_date
        ).first()

    def get_latest_liquidity_analysis(self, symbol: str, as_of_date: Optional[date] = None) -> Optional[LiquidityAnalysis]:
        query = self.db.query(LiquidityAnalysis).filter(LiquidityAnalysis.symbol == symbol)
        if as_of_date is not None:
            query = query.filter(LiquidityAnalysis.trading_date <= as_of_date)
        return query.order_by(desc(LiquidityAnalysis.trading_date)).first()

    def get_liquidity_analysis_for_date(self, symbol: str, trading_date: date) -> Optional[LiquidityAnalysis]:
        return self.db.query(LiquidityAnalysis).filter(
            LiquidityAnalysis.symbol == symbol,
            LiquidityAnalysis.trading_date == trading_date
        ).first()

