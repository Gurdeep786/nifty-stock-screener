from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import Optional, List
from datetime import date
from app.api.deps import get_db
from app.fundamental.models import (
    FundamentalProfile, FinancialStatement, FundamentalMetrics, FundamentalScore, CombinedResearchResult
)
from app.fundamental.schemas import (
    CompanyProfileSchema, FinancialStatementSchema, FundamentalMetricsSchema,
    FundamentalScoreSchema, FundamentalStockDetailResponse, PeerComparisonResponse,
    FundamentalDashboardResponse, FundamentalScreenerResponse, FundamentalStockSummarySchema,
    CombinedResearchResponse, CombinedResearchResultSchema
)
from app.fundamental.services.orchestrator import FundamentalOrchestrator
from app.fundamental.services.peer_comparison_service import PeerComparisonService
from app.fundamental.services.combined_research_service import CombinedResearchService

router = APIRouter()


def _model_to_summary_schema(profile: FundamentalProfile, metrics: Optional[FundamentalMetrics], score: Optional[FundamentalScore]) -> FundamentalStockSummarySchema:
    has_flags = False
    if score and score.red_flags and len(score.red_flags) > 0:
        has_flags = any(rf.get("severity") in ["CRITICAL", "HIGH"] for rf in score.red_flags)

    return FundamentalStockSummarySchema(
        symbol=profile.symbol,
        company_name=profile.company_name,
        sector=profile.sector,
        industry=profile.industry,
        market_cap_crore=float(profile.market_cap_crore) if profile.market_cap_crore else None,
        current_price=float(profile.current_price) if profile.current_price else None,
        fundamental_score=float(score.fundamental_score) if score else None,
        fundamental_risk_score=float(score.fundamental_risk_score) if score else None,
        data_confidence_score=float(score.data_confidence_score) if score else None,
        category=score.category if score else "INSUFFICIENT_DATA",
        pe_ratio=float(metrics.pe_ratio) if (metrics and metrics.pe_ratio) else None,
        pb_ratio=float(metrics.pb_ratio) if (metrics and metrics.pb_ratio) else None,
        roe=float(metrics.roe) if (metrics and metrics.roe) else None,
        debt_to_equity=float(metrics.debt_to_equity) if (metrics and metrics.debt_to_equity) else None,
        revenue_growth_yoy=float(metrics.revenue_growth_yoy) if (metrics and metrics.revenue_growth_yoy) else None,
        net_profit_growth_yoy=float(metrics.net_profit_growth_yoy) if (metrics and metrics.net_profit_growth_yoy) else None,
        free_cash_flow_crore=float(metrics.free_cash_flow_crore) if (metrics and metrics.free_cash_flow_crore) else None,
        growth_trajectory=metrics.growth_trajectory if metrics else "INSUFFICIENT_DATA",
        has_critical_red_flags=has_flags
    )


@router.get("/dashboard", response_model=FundamentalDashboardResponse)
def get_fundamental_dashboard(db: Session = Depends(get_db)):
    """Provides high-level dashboard summaries, top opportunities, and risk clusters."""
    scores = db.query(FundamentalScore).all()
    total = len(scores)

    strong = sum(1 for s in scores if s.category == "STRONG")
    good = sum(1 for s in scores if s.category == "GOOD")
    neutral = sum(1 for s in scores if s.category == "NEUTRAL")
    weak = sum(1 for s in scores if s.category in ["WEAK", "VERY_WEAK"])

    # High debt risk: D/E > 2.0
    high_debt_metrics = db.query(FundamentalMetrics).filter(
        FundamentalMetrics.debt_to_equity > 2.0
    ).all()
    high_debt_symbols = set(m.symbol for m in high_debt_metrics)

    # Cash flow concerns: Negative CFO or cash conversion < 0.5
    cf_concern_metrics = db.query(FundamentalMetrics).filter(
        (FundamentalMetrics.operating_cash_flow_crore < 0) | (FundamentalMetrics.cash_conversion_ratio < 0.5)
    ).all()
    cf_concern_symbols = set(m.symbol for m in cf_concern_metrics)

    # Helper to build summaries
    def _get_summaries(symbols_list, limit=6):
        summaries = []
        for sym in symbols_list[:limit]:
            p = db.query(FundamentalProfile).filter(FundamentalProfile.symbol == sym).first()
            m = db.query(FundamentalMetrics).filter(FundamentalMetrics.symbol == sym).order_by(desc(FundamentalMetrics.statement_date)).first()
            s = db.query(FundamentalScore).filter(FundamentalScore.symbol == sym).order_by(desc(FundamentalScore.score_date)).first()
            if p:
                summaries.append(_model_to_summary_schema(p, m, s))
        return summaries

    top_opp_scores = db.query(FundamentalScore).order_by(desc(FundamentalScore.fundamental_score)).limit(6).all()
    top_opps = _get_summaries([s.symbol for s in top_opp_scores])

    # Reasonable Valuation: P/E between 10 and 25 with Score >= 60
    val_metrics = db.query(FundamentalMetrics).join(
        FundamentalScore, FundamentalMetrics.symbol == FundamentalScore.symbol
    ).filter(
        FundamentalMetrics.pe_ratio >= 10.0,
        FundamentalMetrics.pe_ratio <= 25.0,
        FundamentalScore.fundamental_score >= 60.0
    ).limit(6).all()
    val_opps = _get_summaries([m.symbol for m in val_metrics])

    # Improving Performance: Accelerating or Consistent growth
    improving_metrics = db.query(FundamentalMetrics).filter(
        FundamentalMetrics.growth_trajectory.in_(["ACCELERATING_GROWTH", "CONSISTENT_GROWTH"])
    ).limit(6).all()
    improving_opps = _get_summaries([m.symbol for m in improving_metrics])

    return FundamentalDashboardResponse(
        total_analyzed=total,
        strong_count=strong,
        good_count=good,
        neutral_count=neutral,
        weak_count=weak,
        high_debt_count=len(high_debt_symbols),
        cash_flow_concern_count=len(cf_concern_symbols),
        top_fundamental_opportunities=top_opps,
        high_debt_risk_stocks=_get_summaries(list(high_debt_symbols)),
        cash_flow_concerns=_get_summaries(list(cf_concern_symbols)),
        reasonable_valuation_stocks=val_opps,
        improving_performance_stocks=improving_opps
    )


@router.get("/stocks", response_model=FundamentalScreenerResponse)
def get_fundamental_stocks(
    sector: Optional[str] = Query(None),
    industry: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    min_score: Optional[float] = Query(None, ge=0.0, le=100.0),
    max_risk_score: Optional[float] = Query(None, ge=0.0, le=100.0),
    min_roe: Optional[float] = Query(None),
    max_debt_to_equity: Optional[float] = Query(None),
    min_growth: Optional[float] = Query(None),
    search: Optional[str] = Query(None),
    sort_by: str = Query("fundamental_score"),
    sort_dir: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Filterable, sortable, paginated fundamental screener table."""
    query = db.query(FundamentalProfile)

    if sector:
        query = query.filter(FundamentalProfile.sector == sector)
    if industry:
        query = query.filter(FundamentalProfile.industry == industry)
    if search:
        s_term = f"%{search.upper()}%"
        query = query.filter((FundamentalProfile.symbol.like(s_term)) | (FundamentalProfile.company_name.ilike(s_term)))

    profiles = query.all()

    stock_items: List[FundamentalStockSummarySchema] = []
    for p in profiles:
        m = db.query(FundamentalMetrics).filter(FundamentalMetrics.symbol == p.symbol).order_by(desc(FundamentalMetrics.statement_date)).first()
        s = db.query(FundamentalScore).filter(FundamentalScore.symbol == p.symbol).order_by(desc(FundamentalScore.score_date)).first()

        item = _model_to_summary_schema(p, m, s)

        # Filters
        if category and item.category != category:
            continue
        if min_score is not None and (item.fundamental_score is None or item.fundamental_score < min_score):
            continue
        if max_risk_score is not None and (item.fundamental_risk_score is None or item.fundamental_risk_score > max_risk_score):
            continue
        if min_roe is not None and (item.roe is None or item.roe < min_roe):
            continue
        if max_debt_to_equity is not None and (item.debt_to_equity is None or item.debt_to_equity > max_debt_to_equity):
            continue
        if min_growth is not None and (item.revenue_growth_yoy is None or item.revenue_growth_yoy < min_growth):
            continue

        stock_items.append(item)

    # Sorting
    reverse = (sort_dir.lower() == "desc")
    if sort_by == "fundamental_score":
        stock_items.sort(key=lambda x: (x.fundamental_score is not None, x.fundamental_score or 0.0), reverse=reverse)
    elif sort_by == "market_cap_crore":
        stock_items.sort(key=lambda x: (x.market_cap_crore is not None, x.market_cap_crore or 0.0), reverse=reverse)
    elif sort_by == "roe":
        stock_items.sort(key=lambda x: (x.roe is not None, x.roe or 0.0), reverse=reverse)
    elif sort_by == "pe_ratio":
        stock_items.sort(key=lambda x: (x.pe_ratio is not None, x.pe_ratio or 0.0), reverse=reverse)
    elif sort_by == "revenue_growth_yoy":
        stock_items.sort(key=lambda x: (x.revenue_growth_yoy is not None, x.revenue_growth_yoy or 0.0), reverse=reverse)

    total_count = len(stock_items)
    start_idx = (page - 1) * page_size
    paged_items = stock_items[start_idx : start_idx + page_size]

    return FundamentalScreenerResponse(
        total=total_count,
        page=page,
        page_size=page_size,
        stocks=paged_items
    )


@router.get("/stock/{symbol}", response_model=FundamentalStockDetailResponse)
def get_stock_fundamental_detail(symbol: str, db: Session = Depends(get_db)):
    """Comprehensive single-stock fundamental research page data."""
    sym = symbol.strip().upper().split(".")[0]
    profile = db.query(FundamentalProfile).filter(FundamentalProfile.symbol == sym).first()

    if not profile:
        # If not analyzed yet, run on-demand analysis automatically
        orch = FundamentalOrchestrator(db)
        res = orch.analyze_stock(sym)
        if not res:
            raise HTTPException(status_code=404, detail=f"Fundamental data not available for symbol {sym}")
        profile = res["profile"]

    latest_m = db.query(FundamentalMetrics).filter(
        FundamentalMetrics.symbol == sym
    ).order_by(desc(FundamentalMetrics.statement_date)).first()

    score = db.query(FundamentalScore).filter(
        FundamentalScore.symbol == sym
    ).order_by(desc(FundamentalScore.score_date)).first()

    annual_metrics = db.query(FundamentalMetrics).filter(
        FundamentalMetrics.symbol == sym,
        FundamentalMetrics.period_type == "ANNUAL"
    ).order_by(FundamentalMetrics.statement_date.desc()).all()

    quarterly_metrics = db.query(FundamentalMetrics).filter(
        FundamentalMetrics.symbol == sym,
        FundamentalMetrics.period_type == "QUARTERLY"
    ).order_by(FundamentalMetrics.statement_date.desc()).all()

    red_flags = score.red_flags if (score and score.red_flags) else []

    # Map to schemas
    def _to_metric_schema(m):
        return FundamentalMetricsSchema(
            symbol=m.symbol,
            period=m.period,
            statement_date=m.statement_date,
            period_type=m.period_type,
            report_type=m.report_type,
            revenue_crore=float(m.revenue_crore) if m.revenue_crore else None,
            revenue_growth_yoy=float(m.revenue_growth_yoy) if m.revenue_growth_yoy else None,
            revenue_growth_qoq=float(m.revenue_growth_qoq) if m.revenue_growth_qoq else None,
            operating_profit_crore=float(m.operating_profit_crore) if m.operating_profit_crore else None,
            ebitda_crore=float(m.ebitda_crore) if m.ebitda_crore else None,
            ebitda_margin=float(m.ebitda_margin) if m.ebitda_margin else None,
            net_profit_crore=float(m.net_profit_crore) if m.net_profit_crore else None,
            net_profit_growth_yoy=float(m.net_profit_growth_yoy) if m.net_profit_growth_yoy else None,
            net_profit_growth_qoq=float(m.net_profit_growth_qoq) if m.net_profit_growth_qoq else None,
            eps=float(m.eps) if m.eps else None,
            eps_growth_yoy=float(m.eps_growth_yoy) if m.eps_growth_yoy else None,
            operating_margin=float(m.operating_margin) if m.operating_margin else None,
            net_profit_margin=float(m.net_profit_margin) if m.net_profit_margin else None,
            gross_margin=float(m.gross_margin) if m.gross_margin else None,
            total_assets_crore=float(m.total_assets_crore) if m.total_assets_crore else None,
            total_liabilities_crore=float(m.total_liabilities_crore) if m.total_liabilities_crore else None,
            total_debt_crore=float(m.total_debt_crore) if m.total_debt_crore else None,
            short_term_debt_crore=float(m.short_term_debt_crore) if m.short_term_debt_crore else None,
            long_term_debt_crore=float(m.long_term_debt_crore) if m.long_term_debt_crore else None,
            debt_to_equity=float(m.debt_to_equity) if m.debt_to_equity else None,
            current_ratio=float(m.current_ratio) if m.current_ratio else None,
            quick_ratio=float(m.quick_ratio) if m.quick_ratio else None,
            net_worth_crore=float(m.net_worth_crore) if m.net_worth_crore else None,
            working_capital_crore=float(m.working_capital_crore) if m.working_capital_crore else None,
            operating_cash_flow_crore=float(m.operating_cash_flow_crore) if m.operating_cash_flow_crore else None,
            investing_cash_flow_crore=float(m.investing_cash_flow_crore) if m.investing_cash_flow_crore else None,
            financing_cash_flow_crore=float(m.financing_cash_flow_crore) if m.financing_cash_flow_crore else None,
            free_cash_flow_crore=float(m.free_cash_flow_crore) if m.free_cash_flow_crore else None,
            capex_crore=float(m.capex_crore) if m.capex_crore else None,
            cash_conversion_ratio=float(m.cash_conversion_ratio) if m.cash_conversion_ratio else None,
            roe=float(m.roe) if m.roe else None,
            roce=float(m.roce) if m.roce else None,
            roa=float(m.roa) if m.roa else None,
            asset_turnover=float(m.asset_turnover) if m.asset_turnover else None,
            pe_ratio=float(m.pe_ratio) if m.pe_ratio else None,
            forward_pe=float(m.forward_pe) if m.forward_pe else None,
            pb_ratio=float(m.pb_ratio) if m.pb_ratio else None,
            ps_ratio=float(m.ps_ratio) if m.ps_ratio else None,
            ev_to_ebitda=float(m.ev_to_ebitda) if m.ev_to_ebitda else None,
            dividend_yield=float(m.dividend_yield) if m.dividend_yield else None,
            payout_ratio=float(m.payout_ratio) if m.payout_ratio else None,
            interest_coverage=float(m.interest_coverage) if m.interest_coverage else None,
            net_interest_margin=float(m.net_interest_margin) if m.net_interest_margin else None,
            credit_deposit_ratio=float(m.credit_deposit_ratio) if m.credit_deposit_ratio else None,
            growth_trajectory=m.growth_trajectory
        )

    score_schema = None
    if score:
        score_schema = FundamentalScoreSchema(
            symbol=score.symbol,
            score_date=score.score_date,
            growth_score=float(score.growth_score) if score.growth_score else None,
            profitability_score=float(score.profitability_score) if score.profitability_score else None,
            balance_sheet_score=float(score.balance_sheet_score) if score.balance_sheet_score else None,
            cash_flow_score=float(score.cash_flow_score) if score.cash_flow_score else None,
            efficiency_score=float(score.efficiency_score) if score.efficiency_score else None,
            valuation_score=float(score.valuation_score) if score.valuation_score else None,
            dividend_score=float(score.dividend_score) if score.dividend_score else None,
            fundamental_score=float(score.fundamental_score),
            fundamental_risk_score=float(score.fundamental_risk_score),
            data_confidence_score=float(score.data_confidence_score),
            category=score.category,
            strengths=score.strengths or [],
            weaknesses=score.weaknesses or [],
            red_flags=score.red_flags or [],
            detailed_explanation=score.detailed_explanation
        )

    prof_schema = CompanyProfileSchema(
        symbol=profile.symbol,
        company_name=profile.company_name,
        sector=profile.sector,
        industry=profile.industry,
        market_cap_crore=float(profile.market_cap_crore) if profile.market_cap_crore else None,
        enterprise_value_crore=float(profile.enterprise_value_crore) if profile.enterprise_value_crore else None,
        current_price=float(profile.current_price) if profile.current_price else None,
        currency=profile.currency,
        website=profile.website,
        business_summary=profile.business_summary,
        employees=profile.employees,
        last_reported_fiscal_year=profile.last_reported_fiscal_year,
        most_recent_quarter=profile.most_recent_quarter,
        data_source=profile.data_source
    )

    return FundamentalStockDetailResponse(
        profile=prof_schema,
        latest_metrics=_to_metric_schema(latest_m) if latest_m else None,
        score=score_schema,
        annual_metrics=[_to_metric_schema(m) for m in annual_metrics],
        quarterly_metrics=[_to_metric_schema(m) for m in quarterly_metrics],
        red_flags=red_flags
    )


@router.get("/stock/{symbol}/peers", response_model=PeerComparisonResponse)
def get_stock_peers(symbol: str, db: Session = Depends(get_db)):
    """Industry peer benchmarking with valuation verdict and sector leader."""
    sym = symbol.strip().upper().split(".")[0]
    peer_svc = PeerComparisonService(db)
    return peer_svc.get_peers_for_stock(sym)


@router.post("/analyze/{symbol}")
def trigger_stock_analysis(symbol: str, db: Session = Depends(get_db)):
    """Triggers immediate on-demand fundamental analysis for any stock inside or outside NIFTY 500."""
    sym = symbol.strip().upper().split(".")[0]
    orch = FundamentalOrchestrator(db)
    res = orch.analyze_stock(sym)
    if not res:
        raise HTTPException(status_code=404, detail=f"Failed to analyze symbol {sym}: Data unavailable from market data provider.")
    return {
        "symbol": sym,
        "status": "SUCCESS",
        "company_name": res["profile"].company_name,
        "fundamental_score": float(res["score"].fundamental_score),
        "category": res["score"].category,
        "data_confidence": float(res["score"].data_confidence_score)
    }


@router.post("/batch-sync")
def trigger_universe_batch_sync(
    max_stocks: Optional[int] = Query(20, description="Number of stocks to process in this batch"),
    db: Session = Depends(get_db)
):
    """Triggers batch fundamental analysis across active universe."""
    orch = FundamentalOrchestrator(db)
    return orch.batch_analyze_universe(max_stocks=max_stocks)


@router.get("/combined", response_model=CombinedResearchResponse)
def get_combined_research(
    matrix_category: Optional[str] = Query(None),
    min_combined_score: Optional[float] = Query(None, ge=0.0, le=100.0),
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    """Combined Technical + Fundamental 2x2 matrix ranking and opportunities."""
    comb_svc = CombinedResearchService(db)
    results = comb_svc.get_all_combined_candidates(
        matrix_category=matrix_category,
        min_combined_score=min_combined_score,
        limit=limit,
        offset=offset
    )

    # Matrix distribution counts
    all_comb = db.query(CombinedResearchResult).all()
    dist: Dict[str, int] = {}
    for r in all_comb:
        dist[r.matrix_category] = dist.get(r.matrix_category, 0) + 1

    schemas = [
        CombinedResearchResultSchema(
            symbol=r.symbol,
            trading_date=r.trading_date,
            technical_score=float(r.technical_score) if r.technical_score else None,
            fundamental_score=float(r.fundamental_score) if r.fundamental_score else None,
            combined_score=float(r.combined_score),
            technical_risk_score=float(r.technical_risk_score) if r.technical_risk_score else None,
            fundamental_risk_score=float(r.fundamental_risk_score) if r.fundamental_risk_score else None,
            combined_risk_score=float(r.combined_risk_score),
            technical_confidence=float(r.technical_confidence) if r.technical_confidence else None,
            fundamental_confidence=float(r.fundamental_confidence) if r.fundamental_confidence else None,
            matrix_category=r.matrix_category,
            rank_position=r.rank_position,
            technical_rank_category=r.technical_rank_category,
            fundamental_category=r.fundamental_category,
            summary_explanation=r.summary_explanation,
            key_drivers=r.key_drivers or [],
            cautions=r.cautions or []
        )
        for r in results
    ]

    return CombinedResearchResponse(
        total=len(schemas),
        matrix_distribution=dist,
        candidates=schemas
    )

