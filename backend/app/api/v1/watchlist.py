from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.api.deps import get_db
from app.services.watchlist_service import WatchlistService
from app.schemas.watchlist import (
    WatchlistListResponse,
    WatchlistSaveRequest,
    WatchlistSaveResponse,
    WatchlistUpdateNotesRequest,
    WatchlistItemSchema,
    WatchlistSheetConfigSchema,
    WatchlistSheetConfigUpdate,
)

router = APIRouter()


@router.get("", response_model=WatchlistListResponse)
def get_watchlist(db: Session = Depends(get_db)):
    """Return all saved Watchlist stocks and the linked Google Sheet configuration."""
    service = WatchlistService(db)
    items = service.list_items()
    cfg = service.get_or_create_sheet_config()
    return {
        "total": len(items),
        "items": items,
        "sheet_config": cfg,
    }


@router.post("/save", response_model=WatchlistSaveResponse)
def save_to_watchlist(payload: WatchlistSaveRequest, db: Session = Depends(get_db)):
    """Save scanned stocks to the Watchlist and sync to Google Sheet if configured."""
    service = WatchlistService(db)
    return service.save_items(
        items=payload.items,
        scan_source=payload.scan_source,
        sync_to_google_sheet=payload.sync_to_google_sheet,
    )


@router.patch("/{symbol}", response_model=WatchlistItemSchema)
def update_watchlist_notes(
    symbol: str,
    payload: WatchlistUpdateNotesRequest,
    db: Session = Depends(get_db),
):
    """Update notes for a saved stock in the Watchlist."""
    service = WatchlistService(db)
    updated = service.update_notes(symbol, payload.notes)
    if not updated:
        raise HTTPException(status_code=404, detail=f"{symbol} is not in Watchlist.")
    return updated


@router.delete("/{symbol}")
def delete_watchlist_item(symbol: str, db: Session = Depends(get_db)):
    """Remove a single stock from the Watchlist."""
    service = WatchlistService(db)
    deleted = service.delete_item(symbol)
    if not deleted:
        raise HTTPException(status_code=404, detail=f"{symbol} not found in Watchlist.")
    return {"status": "deleted", "symbol": symbol.strip().upper()}


@router.delete("")
def clear_watchlist(db: Session = Depends(get_db)):
    """Clear all saved stocks from the Watchlist."""
    service = WatchlistService(db)
    removed = service.clear_all()
    return {"status": "cleared", "removed_count": removed}


@router.get("/config/sheet", response_model=WatchlistSheetConfigSchema)
def get_sheet_config(db: Session = Depends(get_db)):
    """Get Google Sheet URL and Apps Script Webhook configuration."""
    service = WatchlistService(db)
    return service.get_or_create_sheet_config()


@router.put("/config/sheet", response_model=WatchlistSheetConfigSchema)
def update_sheet_config(payload: WatchlistSheetConfigUpdate, db: Session = Depends(get_db)):
    """Save Google Sheet URL and Apps Script Webhook URL."""
    service = WatchlistService(db)
    return service.update_sheet_config(payload)


@router.post("/sync-google-sheet")
def sync_watchlist_to_google_sheet(db: Session = Depends(get_db)):
    """Push all Watchlist stocks to the configured live Google Sheet."""
    service = WatchlistService(db)
    ok, msg, count = service.sync_all_to_google_sheet()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    return {"status": "synced", "synced_count": count, "message": msg}
