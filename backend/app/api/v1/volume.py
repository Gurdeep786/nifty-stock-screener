from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.stock_repo import StockRepository
from app.schemas.indicator import VolumeAnalysisSchema

router = APIRouter()


@router.get("/{symbol}", response_model=VolumeAnalysisSchema)
def get_volume_analysis_for_symbol(
    symbol: str,
    db: Session = Depends(get_db)
):
    """Get latest adaptive volume metrics and relative percentiles for a symbol."""
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found.")

    indicator_repo = IndicatorRepository(db)
    vol = indicator_repo.get_latest_volume_analysis(sym)
    if not vol:
        raise HTTPException(status_code=404, detail=f"No volume analysis available yet for {sym}.")

    return VolumeAnalysisSchema(
        symbol=sym,
        trading_date=vol.trading_date,
        vol_sma_5=float(vol.vol_sma_5) if vol.vol_sma_5 is not None else None,
        vol_sma_10=float(vol.vol_sma_10) if vol.vol_sma_10 is not None else None,
        vol_sma_20=float(vol.vol_sma_20) if vol.vol_sma_20 is not None else None,
        vol_sma_50=float(vol.vol_sma_50) if vol.vol_sma_50 is not None else None,
        vol_median_20=float(vol.vol_median_20) if vol.vol_median_20 is not None else None,
        rvol_5=float(vol.rvol_5) if vol.rvol_5 is not None else None,
        rvol_20=float(vol.rvol_20) if vol.rvol_20 is not None else None,
        rvol_50=float(vol.rvol_50) if vol.rvol_50 is not None else None,
        volume_percentile_60=float(vol.volume_percentile_60) if vol.volume_percentile_60 is not None else None,
        activity_classification=vol.activity_classification,
        vol_accel_5_20=float(vol.vol_accel_5_20) if vol.vol_accel_5_20 is not None else None,
        consecutive_expansion_days=vol.consecutive_expansion_days,
        vol_expansion_bullish=vol.vol_expansion_bullish,
        vol_expansion_bearish=vol.vol_expansion_bearish,
        price_vol_relationship=vol.price_vol_relationship
    )

