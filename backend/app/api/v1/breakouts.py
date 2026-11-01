from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.repositories.indicator_repo import IndicatorRepository
from app.engine.breakout_detector import BreakoutDetector
from app.schemas.indicator import BreakoutAnalysisSchema

router = APIRouter()


@router.get("/{symbol}", response_model=BreakoutAnalysisSchema)
def get_breakout_analysis_for_symbol(
    symbol: str,
    db: Session = Depends(get_db)
):
    """Get breakout/breakdown levels and confirmation status without look-ahead bias."""
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found.")

    price_repo = PriceRepository(db)
    hist = price_repo.get_price_history(sym, limit=5)
    if hist.empty:
        raise HTTPException(status_code=404, detail=f"No price history found for {sym}.")

    indicator_repo = IndicatorRepository(db)
    ind = indicator_repo.get_latest_indicators(sym)
    vol = indicator_repo.get_latest_volume_analysis(sym)
    if not ind:
        raise HTTPException(status_code=404, detail=f"No indicators available for {sym}.")

    latest_bar = hist.iloc[-1]
    high = float(latest_bar["High"])
    low = float(latest_bar["Low"])
    close = float(latest_bar["Close"])
    open_p = float(latest_bar["Open"])

    res_20 = float(ind.high_20d) if ind.high_20d is not None else None
    sup_20 = float(ind.low_20d) if ind.low_20d is not None else None
    res_50 = float(ind.high_50d) if ind.high_50d is not None else None
    sup_50 = float(ind.low_50d) if ind.low_50d is not None else None
    rvol_20 = float(vol.rvol_20) if (vol and vol.rvol_20 is not None) else None
    atr_14 = float(ind.atr_14) if ind.atr_14 is not None else None

    brk = BreakoutDetector.evaluate_breakout(
        high, low, close, open_p, res_20, sup_20, res_50, sup_50, rvol_20, atr_14
    )

    return BreakoutAnalysisSchema(
        symbol=sym,
        trading_date=latest_bar["Date"],
        breakout_state=brk["breakout_state"],
        breakout_level=brk["breakout_level"],
        breakdown_level=brk["breakdown_level"],
        distance_pct=brk["distance_pct"],
        atr_distance=brk["atr_distance"],
        volume_confirmed=brk["volume_confirmed"],
        evidence=brk["evidence"]
    )

