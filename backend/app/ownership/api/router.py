from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date

from app.core.database import get_db
from app.ownership.models import (
    ShareholdingPattern, DisclosedShareholder, OwnershipScore,
    MarketInstitutionalCashFlow, QuadFactorResearchResult
)
from app.ownership.schemas import (
    OwnershipDashboardResponseSchema, ForeignMoneyFlowResponseSchema,
    DomesticMoneyFlowResponseSchema, PromoterPledgeResponseSchema,
    SectorOwnershipFlowSchema, MarketCashFlowSchema,
    StockOwnershipDossierSchema, QuadFactorMatrixResponseSchema,
    QuadFactorResultSchema, ShareholdingPatternSchema, DisclosedShareholderSchema
)
from app.ownership.services.ownership_orchestrator import OwnershipOrchestrator
from app.ownership.services.foreign_flow_service import ForeignMoneyFlowService
from app.ownership.services.domestic_flow_service import DomesticMoneyFlowService
from app.ownership.services.promoter_pledge_service import PromoterPledgeService
from app.ownership.services.sector_ownership_service import SectorOwnershipService
from app.ownership.services.quad_factor_research_service import QuadFactorResearchService
from app.models.stock import Stock

router = APIRouter()


@router.get("/dashboard", response_model=OwnershipDashboardResponseSchema)
def get_ownership_dashboard(db: Session = Depends(get_db)):
    """Provides complete Institutional Money Flow Intelligence Dashboard."""
    orchestrator = OwnershipOrchestrator(db)

    # 1. Recent market flows
    market_flows = db.query(MarketInstitutionalCashFlow).order_by(
        MarketInstitutionalCashFlow.trade_date.desc()
    ).limit(10).all()
    if not market_flows:
        market_flows = orchestrator.sync_market_cash_flows(limit_days=10)

    # 2. Foreign money flow data
    foreign_data = ForeignMoneyFlowService.get_foreign_money_flow_data(db)

    # 3. Promoter pledge alerts
    promoter_data = PromoterPledgeService.get_promoter_and_pledge_data(db)

    # 4. Sector flows
    sector_flows = SectorOwnershipService.get_sector_ownership_flows(db)

    # 5. Statistics
    total_covered = db.query(ShareholdingPattern.symbol).distinct().count()
    total_disclosed = db.query(DisclosedShareholder).count()

    return {
        "market_flows_recent": market_flows,
        "sector_flows": sector_flows,
        "top_foreign_accumulation": foreign_data["foreign_money_in"][:10],
        "top_foreign_distribution": foreign_data["foreign_money_out"][:10],
        "critical_pledge_alerts": promoter_data["critical_pledge_stocks"][:10],
        "ownership_statistics": {
            "stocks_covered": total_covered,
            "total_disclosed_institutional_positions": total_disclosed,
            "foreign_accumulating_count": len(foreign_data["foreign_money_in"]),
            "foreign_distributing_count": len(foreign_data["foreign_money_out"])
        }
    }


@router.get("/foreign-flow", response_model=ForeignMoneyFlowResponseSchema)
def get_foreign_money_flow(db: Session = Depends(get_db)):
    """Returns Foreign Money Coming In vs Going Out, New Foreign Entries, and Exits."""
    return ForeignMoneyFlowService.get_foreign_money_flow_data(db)


@router.get("/domestic-flow", response_model=DomesticMoneyFlowResponseSchema)
def get_domestic_money_flow(db: Session = Depends(get_db)):
    """Returns Domestic Institutional Accumulation, Distribution, and Top Mutual Fund positions."""
    return DomesticMoneyFlowService.get_domestic_money_flow_data(db)


@router.get("/promoter-pledge", response_model=PromoterPledgeResponseSchema)
def get_promoter_pledge_monitor(db: Session = Depends(get_db)):
    """Returns promoter stake changes, pledge risk alerts, and promoter buying/selling."""
    return PromoterPledgeService.get_promoter_and_pledge_data(db)


@router.get("/sector-flows", response_model=List[SectorOwnershipFlowSchema])
def get_sector_ownership_flows(db: Session = Depends(get_db)):
    """Returns quarterly sector-wise institutional ownership changes and accumulating counts."""
    return SectorOwnershipService.get_sector_ownership_flows(db)


@router.get("/market-cash-flows", response_model=List[MarketCashFlowSchema])
def get_market_cash_flows(limit: int = Query(30, ge=5, le=100), db: Session = Depends(get_db)):
    """Returns exchange-wide daily FII and DII cash market gross and net flows."""
    flows = db.query(MarketInstitutionalCashFlow).order_by(
        MarketInstitutionalCashFlow.trade_date.desc()
    ).limit(limit).all()
    if not flows:
        orchestrator = OwnershipOrchestrator(db)
        flows = orchestrator.sync_market_cash_flows(limit_days=limit)
    return flows


@router.get("/stock/{symbol}", response_model=StockOwnershipDossierSchema)
def get_stock_ownership_dossier(symbol: str, db: Session = Depends(get_db)):
    """Returns company ownership profile, shareholding breakdown, QoQ pp changes, and top holders."""
    clean_sym = symbol.strip().upper()
    orchestrator = OwnershipOrchestrator(db)

    # Check if stock has patterns; if not, trigger sync
    existing_p = db.query(ShareholdingPattern).filter(ShareholdingPattern.symbol == clean_sym).first()
    if not existing_p:
        result = orchestrator.analyze_stock(clean_sym)
    else:
        patterns = db.query(ShareholdingPattern).filter(
            ShareholdingPattern.symbol == clean_sym
        ).order_by(ShareholdingPattern.filing_date.asc()).all()

        score = db.query(OwnershipScore).filter(
            OwnershipScore.symbol == clean_sym
        ).order_by(OwnershipScore.score_date.desc()).first()

        holders = db.query(DisclosedShareholder).filter(
            DisclosedShareholder.symbol == clean_sym
        ).order_by(DisclosedShareholder.holding_percentage.desc()).limit(15).all()

        latest_p = patterns[-1] if patterns else None
        prev_p = patterns[-2] if len(patterns) > 1 else None
        changes_pp = orchestrator.shareholding_service.calculate_changes_pp(latest_p, prev_p) if latest_p else {}

        stock_obj = db.query(Stock).filter(Stock.symbol == clean_sym).first()
        comp_name = stock_obj.company_name if stock_obj else clean_sym

        result = {
            "symbol": clean_sym,
            "company_name": comp_name,
            "latest_pattern": latest_p,
            "previous_pattern": prev_p,
            "historical_patterns": patterns,
            "changes_pp": changes_pp,
            "score": score,
            "top_shareholders": holders,
            "signals": score.signals if score else []
        }

    return result


@router.get("/quad-factor", response_model=QuadFactorMatrixResponseSchema)
def get_quad_factor_matrix(
    alignment: Optional[str] = None,
    limit: int = Query(500, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """Returns Quad-Factor Research Results (Technical + Fundamental + News + Ownership)."""
    q = db.query(QuadFactorResearchResult)
    if alignment and alignment != "ALL":
        q = q.filter(QuadFactorResearchResult.quad_alignment == alignment)

    candidates = q.order_by(QuadFactorResearchResult.conviction_score.desc()).limit(limit).all()

    if not candidates:
        quad_service = QuadFactorResearchService(db)
        symbols = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "LT", "ITC", "ONGC", "INDIGO", "ASIANPAINT", "TATASTEEL"]
        for sym in symbols:
            try:
                quad_service.compute_quad_factor_for_stock(sym)
            except Exception:
                pass
        q = db.query(QuadFactorResearchResult)
        if alignment and alignment != "ALL":
            q = q.filter(QuadFactorResearchResult.quad_alignment == alignment)
        candidates = q.order_by(QuadFactorResearchResult.conviction_score.desc()).limit(limit).all()

    dist = {
        "QUAD_FACTOR_BULLISH_CONVERGENCE": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "QUAD_FACTOR_BULLISH_CONVERGENCE").count(),
        "INSTITUTIONAL_ACCUMULATION_IN_VALUE": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "INSTITUTIONAL_ACCUMULATION_IN_VALUE").count(),
        "DISTRIBUTION_BULL_TRAP": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "DISTRIBUTION_BULL_TRAP").count(),
        "CONTRARIAN_INSTITUTIONAL_ENTRY": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "CONTRARIAN_INSTITUTIONAL_ENTRY").count(),
        "QUAD_FACTOR_BEARISH_BREAKDOWN": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "QUAD_FACTOR_BEARISH_BREAKDOWN").count(),
        "MIXED_EVIDENCE": db.query(QuadFactorResearchResult).filter(QuadFactorResearchResult.quad_alignment == "MIXED_EVIDENCE").count(),
    }

    return {
        "total": len(candidates),
        "alignment_distribution": dist,
        "candidates": candidates
    }


@router.post("/sync/{symbol}")
def sync_stock_ownership(symbol: str, db: Session = Depends(get_db)):
    """Triggers on-demand shareholding ingestion and scoring for an individual stock."""
    orchestrator = OwnershipOrchestrator(db)
    res = orchestrator.analyze_stock(symbol)
    return {"status": "SUCCESS", "symbol": symbol, "score": res.get("score")}


@router.post("/batch-sync")
def batch_sync_ownership(db: Session = Depends(get_db)):
    """Triggers batch synchronization of shareholding patterns and daily cash flows."""
    orchestrator = OwnershipOrchestrator(db)
    res = orchestrator.batch_sync_universe()
    return {"status": "COMPLETED", "metrics": res}

