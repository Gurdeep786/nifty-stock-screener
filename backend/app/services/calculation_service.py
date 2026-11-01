import pandas as pd
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.repositories.indicator_repo import IndicatorRepository
from app.engine.indicators import TechnicalIndicatorEngine
from app.engine.volume_engine import AdaptiveVolumeEngine
from app.engine.liquidity_engine import LiquidityEngine
from app.core.logging import logger


class CalculationService:
    """Orchestrates technical indicators, adaptive volume, and liquidity calculation workflows."""

    def __init__(self, db: Session):
        self.db = db
        self.stock_repo = StockRepository(db)
        self.price_repo = PriceRepository(db)
        self.indicator_repo = IndicatorRepository(db)

    def calculate_for_symbol(self, symbol: str) -> Dict[str, Any]:
        """Calculates indicators, volume, and liquidity for a symbol from its price history."""
        df = self.price_repo.get_price_history(symbol)
        if len(df) < 15:
            logger.warning(f"Insufficient history ({len(df)} candles < 15 minimum required for baseline warm-up) to compute indicators for {symbol}")
            return {
                "symbol": symbol,
                "status": "INSUFFICIENT_HISTORY",
                "indicators_computed": 0
            }

        # 1. Technical Indicators
        ind_df = TechnicalIndicatorEngine.compute_all_indicators(df)
        saved_ind = self.indicator_repo.save_indicators(symbol, ind_df)

        # 2. Adaptive Volume Analysis
        vol_df = AdaptiveVolumeEngine.compute_volume_metrics(df)
        saved_vol = self.indicator_repo.save_volume_analysis(symbol, vol_df)

        # 3. Liquidity Analysis
        liq_df = LiquidityEngine.compute_liquidity_metrics(df)
        saved_liq = self.indicator_repo.save_liquidity_analysis(symbol, liq_df)

        return {
            "symbol": symbol,
            "status": "SUCCESS",
            "indicators_computed": saved_ind,
            "volume_records_computed": saved_vol,
            "liquidity_records_computed": saved_liq
        }

    def calculate_universe(self, max_stocks: Optional[int] = None) -> Dict[str, Any]:
        """Runs calculations across all active stocks in the universe."""
        stocks = self.stock_repo.list_stocks(is_active=True)
        if max_stocks:
            stocks = stocks[:max_stocks]

        processed = 0
        success = 0
        for s in stocks:
            res = self.calculate_for_symbol(s.symbol)
            processed += 1
            if res["status"] == "SUCCESS":
                success += 1

        return {
            "total_processed": processed,
            "success_count": success,
            "status": "COMPLETED"
        }

