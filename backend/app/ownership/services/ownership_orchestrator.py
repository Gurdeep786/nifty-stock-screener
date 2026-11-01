import logging
from typing import Dict, Any, List, Optional
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session

from app.ownership.models import (
    ShareholdingPattern, DisclosedShareholder, OwnershipScore,
    MarketInstitutionalCashFlow, QuadFactorResearchResult
)
from app.ownership.providers.bse_nse_provider import BSENSEOwnershipProvider
from app.ownership.services.shareholding_service import ShareholdingService
from app.ownership.services.ownership_scoring_service import OwnershipScoringService
from app.ownership.services.quad_factor_research_service import QuadFactorResearchService
from app.models.stock import Stock

logger = logging.getLogger(__name__)


class OwnershipOrchestrator:
    def __init__(self, db: Session):
        self.db = db
        self.provider = BSENSEOwnershipProvider()
        self.shareholding_service = ShareholdingService(db, self.provider)
        self.quad_service = QuadFactorResearchService(db)

    def analyze_stock(self, symbol: str) -> Dict[str, Any]:
        """Runs complete ownership ingestion, percentage-point calculation, scoring and quad synthesis."""
        clean_sym = symbol.strip().upper()

        # 1. Sync shareholding patterns
        patterns = self.shareholding_service.sync_stock_shareholding(clean_sym)
        if not patterns:
            # Query existing in db
            patterns = self.db.query(ShareholdingPattern).filter(
                ShareholdingPattern.symbol == clean_sym
            ).order_by(ShareholdingPattern.filing_date.asc()).all()

        # 2. Evaluate Ownership Score
        score_obj = OwnershipScoringService.evaluate_ownership_score(clean_sym, patterns)

        existing_score = self.db.query(OwnershipScore).filter(
            OwnershipScore.symbol == clean_sym,
            OwnershipScore.score_date == score_obj.score_date
        ).first()

        if existing_score:
            for col in score_obj.__table__.columns.keys():
                if col not in ["id", "symbol", "score_date"]:
                    setattr(existing_score, col, getattr(score_obj, col))
            saved_score = existing_score
        else:
            self.db.add(score_obj)
            saved_score = score_obj

        self.db.commit()

        # 3. Compute Quad-Factor Synthesis
        self.quad_service.compute_quad_factor_for_stock(clean_sym, target_date=score_obj.score_date)

        # 4. Fetch top disclosed holders
        holders = self.db.query(DisclosedShareholder).filter(
            DisclosedShareholder.symbol == clean_sym
        ).order_by(DisclosedShareholder.holding_percentage.desc()).limit(15).all()

        sorted_p = sorted(patterns, key=lambda x: x.filing_date)
        latest_p = sorted_p[-1] if sorted_p else None
        prev_p = sorted_p[-2] if len(sorted_p) > 1 else None
        changes_pp = self.shareholding_service.calculate_changes_pp(latest_p, prev_p) if latest_p else {}

        stock_obj = self.db.query(Stock).filter(Stock.symbol == clean_sym).first()
        comp_name = stock_obj.company_name if stock_obj and stock_obj.company_name else clean_sym

        return {
            "symbol": clean_sym,
            "company_name": comp_name,
            "latest_pattern": latest_p,
            "previous_pattern": prev_p,
            "historical_patterns": sorted_p,
            "changes_pp": changes_pp,
            "score": saved_score,
            "top_shareholders": holders,
            "signals": saved_score.signals or []
        }

    def sync_market_cash_flows(self, limit_days: int = 15) -> List[MarketInstitutionalCashFlow]:
        """Ingests daily market-wide institutional cash flows (FII and DII buy/sell/net in INR Cr)."""
        raw_flows = self.provider.get_daily_exchange_cash_flows(limit_days=limit_days)
        saved = []
        for f in raw_flows:
            existing = self.db.query(MarketInstitutionalCashFlow).filter(
                MarketInstitutionalCashFlow.trade_date == f["trade_date"]
            ).first()
            if existing:
                for k, v in f.items():
                    setattr(existing, k, v)
                saved.append(existing)
            else:
                new_flow = MarketInstitutionalCashFlow(**f)
                self.db.add(new_flow)
                saved.append(new_flow)
        self.db.commit()
        return saved

    def batch_sync_universe(self, symbols: Optional[List[str]] = None) -> Dict[str, Any]:
        """Runs ownership analysis across provided list or all active benchmark stocks."""
        self.sync_market_cash_flows()

        target_symbols = symbols
        if not target_symbols:
            db_stocks = self.db.query(Stock).filter(Stock.is_active == True).limit(50).all()
            target_symbols = [s.symbol for s in db_stocks] if db_stocks else [
                "RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "LT", "ITC", "ONGC", "INDIGO", "ASIANPAINT", "TATASTEEL"
            ]

        success = 0
        failed = 0
        for sym in target_symbols:
            try:
                res = self.analyze_stock(sym)
                if res and res.get("latest_pattern"):
                    success += 1
            except Exception as e:
                logger.error(f"Error analyzing ownership for {sym}: {e}")
                failed += 1

        return {
            "total": len(target_symbols),
            "success": success,
            "failed": failed
        }

