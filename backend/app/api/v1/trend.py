from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.repositories.indicator_repo import IndicatorRepository
from app.engine.trend_detector import TrendDetector
from app.schemas.indicator import TrendAnalysisSchema

router = APIRouter()


@router.get("/{symbol}", response_model=TrendAnalysisSchema)
def get_trend_analysis_for_symbol(
    symbol: str,
    db: Session = Depends(get_db)
):
    """Get multi-factor trend classification and supporting evidence."""
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found.")

    price_repo = PriceRepository(db)
    hist = price_repo.get_price_history(sym, limit=5)
    if hist.empty:
        raise HTTPException(status_code=404, detail=f"No price history found for {sym}.")

    indicator_repo = IndicatorRepository(db)
    inds = indicator_repo.get_recent_indicators(sym, limit=2)
    if not inds:
        raise HTTPException(status_code=404, detail=f"No indicators available for {sym}.")

    ind = inds[0]
    prior_ind = inds[1] if len(inds) > 1 else None

    close = float(hist.iloc[-1]["Close"])
    ema_20 = float(ind.ema_20) if ind.ema_20 is not None else None
    ema_50 = float(ind.ema_50) if ind.ema_50 is not None else None
    ema_200 = float(ind.ema_200) if ind.ema_200 is not None else None
    ema_20_prior = float(prior_ind.ema_20) if prior_ind and prior_ind.ema_20 is not None else None
    adx_14 = float(ind.adx_14) if ind.adx_14 is not None else None
    plus_di = float(ind.plus_di_14) if ind.plus_di_14 is not None else None
    minus_di = float(ind.minus_di_14) if ind.minus_di_14 is not None else None
    rsi_14 = float(ind.rsi_14) if ind.rsi_14 is not None else None

    trend = TrendDetector.detect_trend(
        close, ema_20, ema_50, ema_200, ema_20_prior, adx_14, plus_di, minus_di, rsi_14
    )

    ema_align = "NEUTRAL"
    if ema_20 is not None and ema_50 is not None:
        ema_align = "BULLISH" if (ema_20 > ema_50) else "BEARISH"

    return TrendAnalysisSchema(
        symbol=sym,
        trading_date=hist.iloc[-1]["Date"],
        trend_state=trend["trend_state"],
        trend_score=trend["trend_score"],
        ema_alignment=ema_align,
        ema_20_slope_pct=trend["ema_slope_pct"],
        evidence=trend["evidence"]
    )

