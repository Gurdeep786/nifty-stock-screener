from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date
from app.api.deps import get_db
from app.services.discovery_service import DiscoveryService
from app.repositories.screening_repo import ScreeningRepository
from app.schemas.discovery import DiscoveryListResponse, DiscoveryCandidateSchema

router = APIRouter()


def _format_result_to_candidate(res, default_rank_key: Optional[str] = None) -> DiscoveryCandidateSchema:
    snap = res.technical_snapshot or {}
    rank = snap.get(default_rank_key, res.rank_position) if default_rank_key else res.rank_position
    return DiscoveryCandidateSchema(
        symbol=res.symbol,
        company_name=res.symbol,
        trading_date=res.trading_date,
        rank_position=rank,
        rank_category=res.rank_category,
        strategy_type=res.strategy_type,
        final_score=float(res.final_score),
        confidence_score=float(res.confidence_score),
        risk_score=float(res.risk_score),
        is_selected=res.is_selected,
        rejection_reason=res.rejection_reason,
        latest_close=snap.get("close"),
        pct_change=snap.get("pct_change"),
        rvol_20=snap.get("rvol_20"),
        turnover_cr=snap.get("turnover_cr"),
        trend_state=snap.get("trend_state"),
        breakout_state=snap.get("breakout_state"),
        rsi_14=snap.get("rsi_14"),
        selection_evidence=res.selection_evidence,
        technical_snapshot=snap
    )


@router.get("", response_model=DiscoveryListResponse)
def get_discovery_candidates(
    strategy: Optional[str] = Query(None, description="SWING, TREND_FOLLOWING, MOMENTUM_BREAKOUT, VOLUME_EXPANSION"),
    min_score: Optional[float] = Query(None, ge=0.0, le=100.0),
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Get all ranked candidates from the latest discovery screening run."""
    repo = ScreeningRepository(db)
    results = repo.get_latest_results(strategy_type=strategy, min_score=min_score, limit=limit, offset=offset)
    candidates = [_format_result_to_candidate(r, default_rank_key="combined_rank") for r in results]
    run_d = candidates[0].trading_date if candidates else date.today()
    return {
        "total": len(candidates),
        "strategy": strategy or "ALL",
        "run_date": run_d,
        "candidates": candidates
    }


@router.get("/bullish", response_model=DiscoveryListResponse)
def get_bullish_candidates(
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Get ranked bullish opportunities (Bullish Trend, Momentum Breakout, Volume Expansion)."""
    repo = ScreeningRepository(db)
    results = repo.get_latest_results(
        categories=["BULLISH_TREND", "MOMENTUM_BREAKOUT", "VOLUME_EXPANSION"],
        is_selected_only=True,
        limit=limit,
        offset=offset
    )
    candidates = [_format_result_to_candidate(r, default_rank_key="directional_rank") for r in results]
    run_d = candidates[0].trading_date if candidates else date.today()
    return {
        "total": len(candidates),
        "strategy": "BULLISH_OPPORTUNITIES",
        "run_date": run_d,
        "candidates": candidates
    }


@router.get("/bearish", response_model=DiscoveryListResponse)
def get_bearish_candidates(
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Get ranked bearish opportunities (Bearish Trend, Momentum Breakdown)."""
    repo = ScreeningRepository(db)
    results = repo.get_latest_results(
        categories=["BEARISH_TREND", "MOMENTUM_BREAKDOWN"],
        is_selected_only=True,
        limit=limit,
        offset=offset
    )
    candidates = [_format_result_to_candidate(r, default_rank_key="directional_rank") for r in results]
    run_d = candidates[0].trading_date if candidates else date.today()
    return {
        "total": len(candidates),
        "strategy": "BEARISH_OPPORTUNITIES",
        "run_date": run_d,
        "candidates": candidates
    }


@router.get("/swing", response_model=DiscoveryListResponse)
def get_swing_candidates(
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Get all ranked swing candidates."""
    repo = ScreeningRepository(db)
    results = repo.get_latest_results(strategy_type="SWING", is_selected_only=True, limit=limit, offset=offset)
    candidates = [_format_result_to_candidate(r, default_rank_key="combined_rank") for r in results]
    run_d = candidates[0].trading_date if candidates else date.today()
    return {
        "total": len(candidates),
        "strategy": "SWING",
        "run_date": run_d,
        "candidates": candidates
    }


@router.get("/intraday", response_model=DiscoveryListResponse)
def get_intraday_watchlist(
    limit: int = Query(500, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """
    Returns EOD intraday watchlist candidates based on historical volume expansion and liquidity characteristics.
    Discloses that real-time intraday tick execution requires live market data feeds.
    """
    repo = ScreeningRepository(db)
    results = repo.get_latest_results(rank_category="VOLUME_EXPANSION", limit=limit)
    candidates = [_format_result_to_candidate(r) for r in results]
    run_d = candidates[0].trading_date if candidates else date.today()
    return {
        "total": len(candidates),
        "strategy": "EOD_INTRADAY_WATCHLIST",
        "run_date": run_d,
        "candidates": candidates
    }


@router.get("/intraday/status")
def get_intraday_provider_status():
    """Returns the authorization and operational status of the live intraday streaming engine."""
    from app.providers.intraday_base import NullIntradayDataProvider
    provider = NullIntradayDataProvider()
    return {
        "is_authorized": provider.is_authorized(),
        "provider_name": provider.get_provider_name(),
        "status": "UNAVAILABLE",
        "message": (
            "Live intraday streaming is inactive. Real-time intraday execution signals require an "
            "exchange-authorized market data feed. Daily historical EOD research cannot be substituted as live signals."
        )
    }


@router.post("/scan")
def trigger_screening_scan(
    strategy: str = Query("SWING"),
    as_of_date: Optional[date] = Query(None, description="Historical scan cutoff date (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    """Triggers an immediate discovery screening run across all stocks."""
    service = DiscoveryService(db)
    return service.run_discovery_scan(strategy_name=strategy, as_of_date=as_of_date)

