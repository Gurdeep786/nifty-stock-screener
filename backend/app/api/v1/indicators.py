from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.api.deps import get_db
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.stock_repo import StockRepository
from app.schemas.indicator import TechnicalIndicatorSchema

router = APIRouter()


@router.get("/{symbol}", response_model=TechnicalIndicatorSchema)
def get_indicators_for_symbol(
    symbol: str,
    db: Session = Depends(get_db)
):
    """Get latest technical indicators for a given symbol."""
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found in universe.")

    indicator_repo = IndicatorRepository(db)
    ind = indicator_repo.get_latest_indicators(sym)
    if not ind:
        raise HTTPException(status_code=404, detail=f"No indicators calculated yet for {sym}.")

    return TechnicalIndicatorSchema(
        symbol=sym,
        trading_date=ind.trading_date,
        ema_9=float(ind.ema_9) if ind.ema_9 is not None else None,
        ema_20=float(ind.ema_20) if ind.ema_20 is not None else None,
        ema_50=float(ind.ema_50) if ind.ema_50 is not None else None,
        ema_100=float(ind.ema_100) if ind.ema_100 is not None else None,
        ema_200=float(ind.ema_200) if ind.ema_200 is not None else None,
        sma_20=float(ind.sma_20) if ind.sma_20 is not None else None,
        sma_50=float(ind.sma_50) if ind.sma_50 is not None else None,
        sma_200=float(ind.sma_200) if ind.sma_200 is not None else None,
        rsi_14=float(ind.rsi_14) if ind.rsi_14 is not None else None,
        macd=float(ind.macd) if ind.macd is not None else None,
        macd_signal=float(ind.macd_signal) if ind.macd_signal is not None else None,
        macd_hist=float(ind.macd_hist) if ind.macd_hist is not None else None,
        roc_10=float(ind.roc_10) if ind.roc_10 is not None else None,
        adx_14=float(ind.adx_14) if ind.adx_14 is not None else None,
        plus_di_14=float(ind.plus_di_14) if ind.plus_di_14 is not None else None,
        minus_di_14=float(ind.minus_di_14) if ind.minus_di_14 is not None else None,
        atr_14=float(ind.atr_14) if ind.atr_14 is not None else None,
        atr_pct=float(ind.atr_pct) if ind.atr_pct is not None else None,
        bb_upper=float(ind.bb_upper) if ind.bb_upper is not None else None,
        bb_middle=float(ind.bb_middle) if ind.bb_middle is not None else None,
        bb_lower=float(ind.bb_lower) if ind.bb_lower is not None else None,
        bb_width=float(ind.bb_width) if ind.bb_width is not None else None,
        hist_volatility_20=float(ind.hist_volatility_20) if ind.hist_volatility_20 is not None else None,
        high_20d=float(ind.high_20d) if ind.high_20d is not None else None,
        low_20d=float(ind.low_20d) if ind.low_20d is not None else None,
        high_50d=float(ind.high_50d) if ind.high_50d is not None else None,
        low_50d=float(ind.low_50d) if ind.low_50d is not None else None,
    )

