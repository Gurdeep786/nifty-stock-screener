from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, timezone
import httpx
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.models.watchlist import WatchlistItem, WatchlistSheetConfig
from app.schemas.watchlist import WatchlistStockInput, WatchlistSheetConfigUpdate
from app.core.config import settings
from app.core.logging import logger


class WatchlistService:
    """Manages saved scan Watchlist items and optional Google Sheet Webhook synchronization."""

    def __init__(self, db: Session):
        self.db = db

    def get_or_create_sheet_config(self) -> WatchlistSheetConfig:
        cfg = self.db.query(WatchlistSheetConfig).first()
        if not cfg:
            cfg = WatchlistSheetConfig(
                sheet_url=settings.DEFAULT_GOOGLE_SHEET_URL,
                webhook_url=settings.DEFAULT_GOOGLE_SHEET_WEBHOOK_URL,
                auto_sync_enabled=True,
            )
            self.db.add(cfg)
            self.db.commit()
            self.db.refresh(cfg)
        elif not cfg.sheet_url and settings.DEFAULT_GOOGLE_SHEET_URL:
            cfg.sheet_url = settings.DEFAULT_GOOGLE_SHEET_URL
            if not cfg.webhook_url and settings.DEFAULT_GOOGLE_SHEET_WEBHOOK_URL:
                cfg.webhook_url = settings.DEFAULT_GOOGLE_SHEET_WEBHOOK_URL
            self.db.commit()
            self.db.refresh(cfg)
        return cfg

    def update_sheet_config(self, payload: WatchlistSheetConfigUpdate) -> WatchlistSheetConfig:
        cfg = self.get_or_create_sheet_config()
        cfg.sheet_url = (payload.sheet_url or "").strip()
        cfg.webhook_url = (payload.webhook_url or "").strip()
        cfg.auto_sync_enabled = payload.auto_sync_enabled
        cfg.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(cfg)
        return cfg

    def list_items(self) -> List[WatchlistItem]:
        return (
            self.db.query(WatchlistItem)
            .order_by(desc(WatchlistItem.saved_at))
            .all()
        )

    def save_items(
        self,
        items: List[WatchlistStockInput],
        scan_source: str = "Custom Swing Scan",
        sync_to_google_sheet: bool = True,
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        added_count = 0
        updated_count = 0
        saved_models: List[WatchlistItem] = []

        for item in items:
            sym = item.symbol.strip().upper()
            if not sym:
                continue

            price = item.saved_price if item.saved_price is not None else item.close
            existing = (
                self.db.query(WatchlistItem)
                .filter(WatchlistItem.symbol == sym)
                .first()
            )
            if existing:
                existing.company_name = item.company_name or existing.company_name
                existing.sector = item.sector or existing.sector
                existing.saved_price = price
                existing.day_change_pct = item.day_change_pct
                existing.perf_1m_pct = item.perf_1m_pct
                existing.perf_3m_pct = item.perf_3m_pct
                existing.rs_score = item.rs_score
                existing.rvol_30d = item.rvol_30d
                existing.turnover_cr = item.turnover_cr
                existing.vcp_score = item.vcp_score
                existing.purple_dots_4m = item.purple_dots_4m or 0
                existing.last_bar_range_pct = item.last_bar_range_pct
                existing.entry_signals = item.entry_signals or []
                existing.scan_source = scan_source or existing.scan_source
                if item.notes is not None:
                    existing.notes = item.notes
                existing.saved_at = now
                existing.updated_at = now
                saved_models.append(existing)
                updated_count += 1
            else:
                obj = WatchlistItem(
                    symbol=sym,
                    company_name=item.company_name,
                    sector=item.sector,
                    saved_price=price,
                    day_change_pct=item.day_change_pct,
                    perf_1m_pct=item.perf_1m_pct,
                    perf_3m_pct=item.perf_3m_pct,
                    rs_score=item.rs_score,
                    rvol_30d=item.rvol_30d,
                    turnover_cr=item.turnover_cr,
                    vcp_score=item.vcp_score,
                    purple_dots_4m=item.purple_dots_4m or 0,
                    last_bar_range_pct=item.last_bar_range_pct,
                    entry_signals=item.entry_signals or [],
                    scan_source=scan_source or "Custom Swing Scan",
                    notes=item.notes,
                    saved_at=now,
                    updated_at=now,
                )
                self.db.add(obj)
                saved_models.append(obj)
                added_count += 1

        self.db.commit()
        for obj in saved_models:
            self.db.refresh(obj)

        sheet_synced = False
        sheet_msg = None
        if sync_to_google_sheet:
            cfg = self.get_or_create_sheet_config()
            if cfg.auto_sync_enabled and cfg.webhook_url:
                sheet_synced, sheet_msg = self.push_rows_to_google_sheet(cfg.webhook_url, saved_models)
                if sheet_synced:
                    sync_ts = datetime.now(timezone.utc)
                    for obj in saved_models:
                        obj.google_sheet_synced = True
                        obj.google_sheet_synced_at = sync_ts
                    self.db.commit()
                    for obj in saved_models:
                        self.db.refresh(obj)

        return {
            "saved_count": len(saved_models),
            "added_count": added_count,
            "updated_count": updated_count,
            "google_sheet_synced": sheet_synced,
            "google_sheet_message": sheet_msg,
            "items": saved_models,
        }

    def update_notes(self, symbol: str, notes: str) -> Optional[WatchlistItem]:
        sym = symbol.strip().upper()
        obj = self.db.query(WatchlistItem).filter(WatchlistItem.symbol == sym).first()
        if not obj:
            return None
        obj.notes = notes
        obj.updated_at = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(obj)
        return obj

    def delete_item(self, symbol: str) -> bool:
        sym = symbol.strip().upper()
        obj = self.db.query(WatchlistItem).filter(WatchlistItem.symbol == sym).first()
        if not obj:
            return False
        self.db.delete(obj)
        self.db.commit()
        return True

    def clear_all(self) -> int:
        count = self.db.query(WatchlistItem).delete()
        self.db.commit()
        return count

    def sync_all_to_google_sheet(self) -> Tuple[bool, str, int]:
        cfg = self.get_or_create_sheet_config()
        if not cfg.webhook_url:
            return False, "No Google Apps Script Webhook URL configured.", 0
        items = self.list_items()
        if not items:
            return False, "Watchlist is empty. Save stocks from Scan first.", 0
        ok, msg = self.push_rows_to_google_sheet(cfg.webhook_url, items, replace_all=True)
        if ok:
            now = datetime.now(timezone.utc)
            for obj in items:
                obj.google_sheet_synced = True
                obj.google_sheet_synced_at = now
            self.db.commit()
        return ok, msg, len(items)

    @staticmethod
    def push_rows_to_google_sheet(
        webhook_url: str,
        items: List[WatchlistItem],
        replace_all: bool = False,
    ) -> Tuple[bool, str]:
        """Pushes watchlist rows as JSON to a Google Apps Script Web App URL."""
        rows_payload = [
            {
                "symbol": obj.symbol,
                "company_name": obj.company_name or "",
                "sector": obj.sector or "",
                "saved_price": float(obj.saved_price) if obj.saved_price is not None else "",
                "day_change_pct": float(obj.day_change_pct) if obj.day_change_pct is not None else "",
                "perf_1m_pct": float(obj.perf_1m_pct) if obj.perf_1m_pct is not None else "",
                "perf_3m_pct": float(obj.perf_3m_pct) if obj.perf_3m_pct is not None else "",
                "rs_score": float(obj.rs_score) if obj.rs_score is not None else "",
                "rvol_30d": float(obj.rvol_30d) if obj.rvol_30d is not None else "",
                "turnover_cr": float(obj.turnover_cr) if obj.turnover_cr is not None else "",
                "vcp_score": float(obj.vcp_score) if obj.vcp_score is not None else "",
                "purple_dots_4m": obj.purple_dots_4m or 0,
                "entry_signals": ", ".join(obj.entry_signals or []),
                "scan_source": obj.scan_source or "Custom Swing Scan",
                "notes": obj.notes or "",
                "saved_at": obj.saved_at.strftime("%Y-%m-%d %H:%M") if obj.saved_at else "",
            }
            for obj in items
        ]

        if "/macros/library/" in webhook_url:
            return (
                False,
                "You pasted a Google Apps Script Library URL (/macros/library/...). "
                "Please deploy as a Web app instead: Extensions → Apps Script → Deploy → New deployment → "
                "Select type: Web app → Execute as: Me → Who has access: Anyone → copy the URL ending in /exec.",
            )

        try:
            with httpx.Client(timeout=15.0, follow_redirects=True) as client:
                resp = client.post(
                    webhook_url,
                    json={"mode": "replace" if replace_all else "upsert", "rows": rows_payload},
                )
            if 200 <= resp.status_code < 300:
                return True, f"Synced {len(rows_payload)} stock(s) to live Google Sheet."
            if resp.status_code in (401, 403):
                return (
                    False,
                    f"Google Sheet webhook returned HTTP {resp.status_code} (Unauthorized). "
                    "In your Google Sheet: Extensions → Apps Script → Deploy → Manage deployments → Edit (pencil icon) → "
                    "set 'Execute as' = Me and 'Who has access' = Anyone → Deploy.",
                )
            return False, f"Google Sheet webhook returned HTTP {resp.status_code}."
        except Exception as exc:
            logger.warning(f"Failed to push rows to Google Sheet webhook: {exc}")
            return False, f"Google Sheet sync failed: {exc}"
