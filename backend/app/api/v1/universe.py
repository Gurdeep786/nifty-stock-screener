from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from app.api.deps import get_db
from app.services.universe_service import UniverseService
from app.schemas.stock import StockUniverseListResponse, UniverseSyncResponse, StockSchema

router = APIRouter()


@router.get("", response_model=StockUniverseListResponse)
def get_universe(
    is_active: Optional[bool] = Query(True, description="Filter by active index constituents"),
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """List NIFTY 500 constituents with sectors and sync status."""
    service = UniverseService(db)
    all_stocks = service.get_universe_stocks(is_active=is_active)
    sliced = all_stocks[offset: offset + limit]
    return {
        "total": len(all_stocks),
        "stocks": [StockSchema(**s) for s in sliced]
    }


@router.post("/sync", response_model=UniverseSyncResponse)
def sync_universe(db: Session = Depends(get_db)):
    """Triggers dynamic synchronization of NIFTY 500 constituents."""
    service = UniverseService(db)
    return service.sync_nifty500_universe()

