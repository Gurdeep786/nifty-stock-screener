from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.stock_repo import StockRepository
from app.schemas.indicator import LiquidityAnalysisSchema
from app.engine.liquidity_engine import CRORE_INR

router = APIRouter()


@router.get("/{symbol}", response_model=LiquidityAnalysisSchema)
def get_liquidity_analysis_for_symbol(
    symbol: str,
    db: Session = Depends(get_db)
):
    """Get latest liquidity metrics, turnover in INR, and liquidity tier."""
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found.")

    indicator_repo = IndicatorRepository(db)
    liq = indicator_repo.get_latest_liquidity_analysis(sym)
    if not liq:
        raise HTTPException(status_code=404, detail=f"No liquidity analysis available yet for {sym}.")

    turnover = float(liq.avg_turnover_20d) if liq.avg_turnover_20d is not None else None
    turnover_cr = (turnover / CRORE_INR) if turnover is not None else None

    return LiquidityAnalysisSchema(
        symbol=sym,
        trading_date=liq.trading_date,
        avg_turnover_20d=turnover,
        avg_turnover_20d_cr=round(turnover_cr, 2) if turnover_cr is not None else None,
        avg_turnover_50d=float(liq.avg_turnover_50d) if liq.avg_turnover_50d is not None else None,
        median_turnover_20d=float(liq.median_turnover_20d) if liq.median_turnover_20d is not None else None,
        avg_share_volume_20d=float(liq.avg_share_volume_20d) if liq.avg_share_volume_20d is not None else None,
        liquidity_tier=liq.liquidity_tier,
        delivery_pct=float(liq.delivery_pct) if liq.delivery_pct is not None else None,
        bid_ask_spread_bps=float(liq.bid_ask_spread_bps) if liq.bid_ask_spread_bps is not None else None,
        meets_minimum_liquidity=liq.meets_minimum_liquidity
    )

