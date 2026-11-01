from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.api.deps import get_db
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.repositories.screening_repo import ScreeningRepository
from app.schemas.explanation import StockExplanationResponse

router = APIRouter()


@router.get("/{symbol}/explanation", response_model=StockExplanationResponse)
def get_stock_explanation(
    symbol: str,
    db: Session = Depends(get_db)
):
    """
    Returns full measurable evidence, positive drivers, and risk/caution factors
    explaining why a stock was selected or rejected in the discovery engine.
    """
    sym = symbol.upper()
    stock_repo = StockRepository(db)
    if not stock_repo.get_stock(sym):
        raise HTTPException(status_code=404, detail=f"Stock symbol {sym} not found.")

    screening_repo = ScreeningRepository(db)
    result = screening_repo.get_stock_result(sym)

    if not result:
        raise HTTPException(status_code=404, detail=f"No screening run found yet for {sym}.")

    evidence = result.selection_evidence or {}

    return StockExplanationResponse(
        symbol=sym,
        is_selected=result.is_selected,
        summary=evidence.get("summary", f"{sym} screening result evaluation complete."),
        opportunity_score=float(result.final_score),
        risk_score=float(result.risk_score),
        confidence_score=float(result.confidence_score),
        positive_factors=evidence.get("positive_factors", []),
        caution_factors=evidence.get("caution_factors", []),
        technical_evidence=evidence.get("technical_evidence", []),
        rejection_reason=result.rejection_reason,
        intraday_disclosure=evidence.get("intraday_disclosure", "Analysis derived from completed daily OHLCV sessions.")
    )


@router.get("/{symbol}/candles")
def get_stock_candles(
    symbol: str,
    limit: int = Query(120, ge=10, le=500),
    db: Session = Depends(get_db)
) -> List[Dict[str, Any]]:
    """Returns historical OHLCV candles formatted for frontend financial charting."""
    sym = symbol.upper()
    price_repo = PriceRepository(db)
    hist = price_repo.get_price_history(sym, limit=limit)
    if hist.empty:
        raise HTTPException(status_code=404, detail=f"No historical prices found for {sym}.")

    records = []
    for _, row in hist.iterrows():
        records.append({
            "date": str(row["Date"]),
            "open": float(row["Open"]),
            "high": float(row["High"]),
            "low": float(row["Low"]),
            "close": float(row["Close"]),
            "volume": int(row["Volume"]),
            "turnover": float(row.get("Traded_Value", 0.0))
        })
    return records

