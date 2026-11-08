from typing import List, Optional
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.core.database import get_db
from app.combined.models import (
    CombinedAnalysisRun,
    CombinedStockResult,
    CombinedScoringConfiguration
)
from app.combined.schemas import (
    ScoringWeightsConfigSchema,
    UpdateScoringConfigSchema,
    CombinedStockResultSummarySchema,
    CombinedStockResultDetailSchema,
    CombinedAnalysisRunSummarySchema,
    StartRunRequestSchema,
    PaginatedCombinedResultsSchema,
    StockComparisonResponseSchema
)
from app.combined.services.orchestrator import CombinedOpportunityOrchestrator

router = APIRouter()


@router.post("/runs", response_model=CombinedAnalysisRunSummarySchema)
def trigger_combined_analysis_run(
    request: StartRunRequestSchema,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """Triggers an end-to-end Combined Opportunity Analysis run across the universe."""
    orchestrator = CombinedOpportunityOrchestrator(db)
    if request.run_background:
        # Create a preliminary run record and execute in background task
        run_record = orchestrator.run_combined_analysis(
            as_of_date=request.as_of_date,
            strategy_type=request.strategy_type
        )
        return run_record
    else:
        return orchestrator.run_combined_analysis(
            as_of_date=request.as_of_date,
            strategy_type=request.strategy_type
        )


@router.get("/runs/latest", response_model=CombinedAnalysisRunSummarySchema)
def get_latest_run(db: Session = Depends(get_db)):
    """Returns the latest completed combined research run summary."""
    run = db.query(CombinedAnalysisRun).filter(
        CombinedAnalysisRun.status == "COMPLETED"
    ).order_by(desc(CombinedAnalysisRun.id)).first()

    if not run:
        # If no completed run exists, trigger one automatically
        orchestrator = CombinedOpportunityOrchestrator(db)
        run = orchestrator.run_combined_analysis()

    return run


@router.get("/runs/{run_id}", response_model=CombinedAnalysisRunSummarySchema)
def get_run_by_id(run_id: int, db: Session = Depends(get_db)):
    """Returns a specific analysis run snapshot."""
    run = db.query(CombinedAnalysisRun).filter(CombinedAnalysisRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail=f"Run ID {run_id} not found.")
    return run


@router.get("/results", response_model=PaginatedCombinedResultsSchema)
def get_combined_results(
    run_id: Optional[int] = None,
    classification: Optional[str] = None,
    risk_category: Optional[str] = None,
    min_confidence: Optional[float] = None,
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
    search: Optional[str] = None,
    news_filter: Optional[str] = Query(None, description="HIGH_CATALYST, BULLISH_NEWS, BEARISH_NEWS, ACTIVE_NEWS"),
    only_actionable: bool = Query(False, description="Filter out INSUFFICIENT_EVIDENCE to show only verified actionable stocks"),
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """Returns paginated, multi-filter combined research results."""
    # If no run_id supplied, default to latest completed run
    if not run_id:
        latest = db.query(CombinedAnalysisRun).filter(
            CombinedAnalysisRun.status == "COMPLETED"
        ).order_by(desc(CombinedAnalysisRun.id)).first()
        if not latest:
            orchestrator = CombinedOpportunityOrchestrator(db)
            latest = orchestrator.run_combined_analysis()
        target_run_id = latest.id
        run_summary = latest
    else:
        target_run_id = run_id
        run_summary = db.query(CombinedAnalysisRun).filter(CombinedAnalysisRun.id == run_id).first()

    query = db.query(CombinedStockResult).filter(CombinedStockResult.run_id == target_run_id)

    if only_actionable:
        query = query.filter(CombinedStockResult.is_eligible == True)

    if classification and classification != "ALL":
        if classification in ["HIGH_NEWS_CATALYST", "NEWS_CATALYST"]:
            query = query.filter(CombinedStockResult.news_score >= 65.0)
        elif classification == "BULLISH_NEWS":
            query = query.filter(CombinedStockResult.news_score >= 55.0)
        elif classification == "BEARISH_NEWS":
            query = query.filter(CombinedStockResult.news_score < 45.0, CombinedStockResult.news_score.isnot(None))
        elif classification in ["NEWS_LEVEL", "NEWS_SORT"]:
            query = query.filter(CombinedStockResult.news_score.isnot(None))
        else:
            query = query.filter(CombinedStockResult.classification == classification)

    if risk_category and risk_category != "ALL":
        query = query.filter(CombinedStockResult.risk_category == risk_category)

    if min_confidence is not None:
        query = query.filter(CombinedStockResult.confidence_score >= min_confidence)

    if min_score is not None:
        query = query.filter(CombinedStockResult.combined_score >= min_score)

    if max_score is not None:
        query = query.filter(CombinedStockResult.combined_score <= max_score)

    if news_filter:
        if news_filter == "HIGH_CATALYST":
            query = query.filter(CombinedStockResult.news_score >= 65.0)
        elif news_filter == "BULLISH_NEWS":
            query = query.filter(CombinedStockResult.news_score >= 55.0)
        elif news_filter == "BEARISH_NEWS":
            query = query.filter(CombinedStockResult.news_score < 45.0, CombinedStockResult.news_score.isnot(None))
        elif news_filter == "ACTIVE_NEWS":
            query = query.filter(CombinedStockResult.news_score.isnot(None))

    if search:
        search_pattern = f"%{search.strip().upper()}%"
        query = query.filter(
            (CombinedStockResult.symbol.like(search_pattern)) |
            (CombinedStockResult.company_name.ilike(f"%{search.strip()}%")) |
            (CombinedStockResult.sector.ilike(f"%{search.strip()}%"))
        )

    total = query.count()
    pages = max(1, (total + limit - 1) // limit)

    # Order according to classification context (sort by news level if news classification selected)
    order_clauses = [desc(CombinedStockResult.is_eligible)]
    if classification in ["HIGH_NEWS_CATALYST", "NEWS_CATALYST", "BULLISH_NEWS", "NEWS_LEVEL", "NEWS_SORT"] or news_filter in ["HIGH_CATALYST", "BULLISH_NEWS", "ACTIVE_NEWS"]:
        order_clauses.append(desc(CombinedStockResult.news_score))
        order_clauses.append(desc(CombinedStockResult.combined_score))
    elif classification == "BEARISH_NEWS" or news_filter == "BEARISH_NEWS":
        order_clauses.append(CombinedStockResult.news_score.asc())
        order_clauses.append(desc(CombinedStockResult.combined_score))
    else:
        order_clauses.append(desc(CombinedStockResult.combined_score))

    results = query.order_by(*order_clauses).offset((page - 1) * limit).limit(limit).all()

    # Pre-fetch latest news for displayed symbols to enable instant hover tooltips
    displayed_symbols = [r.symbol for r in results]
    news_by_symbol = {}
    if displayed_symbols:
        from app.news.models import CompanyNewsMapping, NewsArticle
        mappings = db.query(CompanyNewsMapping, NewsArticle).join(
            NewsArticle, CompanyNewsMapping.article_id == NewsArticle.id
        ).filter(
            CompanyNewsMapping.symbol.in_(displayed_symbols)
        ).order_by(NewsArticle.published_at.desc()).all()

        for m, a in mappings:
            if m.symbol not in news_by_symbol:
                news_by_symbol[m.symbol] = []
            if len(news_by_symbol[m.symbol]) < 3:
                news_by_symbol[m.symbol].append({
                    "headline": a.headline,
                    "sentiment": a.sentiment,
                    "sentiment_score": float(a.sentiment_score) if a.sentiment_score else 0.0,
                    "source_name": a.source_id,
                    "published_at": a.published_at.strftime("%d %b %Y") if a.published_at else None,
                    "transmission_channel": m.transmission_channel or a.category,
                    "summary": a.summary[:200] if a.summary else None
                })

    serialized_results = []
    for r in results:
        stock_news = news_by_symbol.get(r.symbol, [])
        first_hl = stock_news[0]["headline"] if stock_news else (r.key_catalysts[0] if (r.key_catalysts and len(r.key_catalysts) > 0) else None)
        first_sent = stock_news[0]["sentiment"] if stock_news else None

        item = {col.name: getattr(r, col.name) for col in r.__table__.columns}
        item["key_catalysts"] = r.key_catalysts or []
        item["latest_news_headline"] = first_hl
        item["latest_news_sentiment"] = first_sent
        item["latest_news_items"] = stock_news
        serialized_results.append(item)

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "results": serialized_results,
        "run_summary": run_summary
    }


@router.get("/stock/{symbol}", response_model=CombinedStockResultDetailSchema)
def get_stock_combined_detail(symbol: str, db: Session = Depends(get_db)):
    """Returns complete multi-dimensional evidence, risk, and AI explanation for a stock."""
    clean_sym = symbol.strip().upper()
    result = db.query(CombinedStockResult).filter(
        CombinedStockResult.symbol == clean_sym
    ).order_by(desc(CombinedStockResult.id)).first()

    if not result:
        # Perform live evaluation if not yet run
        orchestrator = CombinedOpportunityOrchestrator(db)
        eval_dict = orchestrator.evaluate_stock(clean_sym)
        result_dict = eval_dict
    else:
        result_dict = {col.name: getattr(result, col.name) for col in result.__table__.columns}

    # Fetch news articles specifically mapped to this stock or mentioning this stock
    from app.news.models import CompanyNewsMapping, NewsArticle
    mappings = db.query(CompanyNewsMapping, NewsArticle).join(
        NewsArticle, CompanyNewsMapping.article_id == NewsArticle.id
    ).filter(
        CompanyNewsMapping.symbol == clean_sym
    ).order_by(NewsArticle.published_at.desc()).limit(10).all()

    stock_news = []
    for m, a in mappings:
        stock_news.append({
            "id": a.id,
            "headline": a.headline,
            "sentiment": a.sentiment,
            "sentiment_score": float(a.sentiment_score) if a.sentiment_score else 0.0,
            "source_name": a.source_id,
            "source_url": a.source_url,
            "published_at": a.published_at.strftime("%d %b %Y, %I:%M %p") if a.published_at else None,
            "category": a.category,
            "transmission_channel": m.transmission_channel or a.category,
            "impact_direction": m.impact_direction,
            "reasoning": m.reasoning,
            "summary": a.summary
        })

    # If no mapped news found, fallback to search headline mentions
    if not stock_news:
        unmapped_articles = db.query(NewsArticle).filter(
            NewsArticle.headline.ilike(f"%{clean_sym}%")
        ).order_by(NewsArticle.published_at.desc()).limit(5).all()
        for a in unmapped_articles:
            stock_news.append({
                "id": a.id,
                "headline": a.headline,
                "sentiment": a.sentiment,
                "sentiment_score": float(a.sentiment_score) if a.sentiment_score else 0.0,
                "source_name": a.source_id,
                "source_url": a.source_url,
                "published_at": a.published_at.strftime("%d %b %Y, %I:%M %p") if a.published_at else None,
                "category": a.category,
                "transmission_channel": a.category,
                "impact_direction": a.sentiment,
                "reasoning": a.summary or a.headline,
                "summary": a.summary
            })

    result_dict["news_articles"] = stock_news
    result_dict["latest_news_items"] = stock_news[:3]
    result_dict["latest_news_headline"] = stock_news[0]["headline"] if stock_news else None
    result_dict["latest_news_sentiment"] = stock_news[0]["sentiment"] if stock_news else None

    return result_dict


@router.get("/stock/{symbol}/history", response_model=List[CombinedStockResultSummarySchema])
def get_stock_history(symbol: str, limit: int = Query(10, ge=1, le=50), db: Session = Depends(get_db)):
    """Returns historical combined research snapshots for a stock across runs."""
    clean_sym = symbol.strip().upper()
    return db.query(CombinedStockResult).filter(
        CombinedStockResult.symbol == clean_sym
    ).order_by(desc(CombinedStockResult.id)).limit(limit).all()


@router.get("/stock/{symbol}/compare", response_model=StockComparisonResponseSchema)
def compare_stock_runs(
    symbol: str,
    current_run_id: Optional[int] = None,
    previous_run_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """Compares current vs previous research runs for a stock."""
    orchestrator = CombinedOpportunityOrchestrator(db)
    return orchestrator.compare_stock_runs(symbol, current_run_id, previous_run_id)


@router.get("/opportunities/bullish", response_model=List[CombinedStockResultSummarySchema])
def get_bullish_opportunities(limit: int = Query(20, ge=1, le=50), db: Session = Depends(get_db)):
    """Returns top ranked bullish opportunities from the latest completed run."""
    latest_run = db.query(CombinedAnalysisRun).filter(
        CombinedAnalysisRun.status == "COMPLETED"
    ).order_by(desc(CombinedAnalysisRun.id)).first()

    if not latest_run:
        return []

    return db.query(CombinedStockResult).filter(
        CombinedStockResult.run_id == latest_run.id,
        CombinedStockResult.classification == "BULLISH",
        CombinedStockResult.is_eligible == True
    ).order_by(desc(CombinedStockResult.combined_score)).limit(limit).all()


@router.get("/opportunities/bearish", response_model=List[CombinedStockResultSummarySchema])
def get_bearish_opportunities(limit: int = Query(20, ge=1, le=50), db: Session = Depends(get_db)):
    """Returns top ranked bearish opportunities from the latest completed run."""
    latest_run = db.query(CombinedAnalysisRun).filter(
        CombinedAnalysisRun.status == "COMPLETED"
    ).order_by(desc(CombinedAnalysisRun.id)).first()

    if not latest_run:
        return []

    return db.query(CombinedStockResult).filter(
        CombinedStockResult.run_id == latest_run.id,
        CombinedStockResult.classification == "BEARISH",
        CombinedStockResult.is_eligible == True
    ).order_by(CombinedStockResult.combined_score.asc()).limit(limit).all()


@router.get("/opportunities/high-risk", response_model=List[CombinedStockResultSummarySchema])
def get_high_risk_stocks(limit: int = Query(20, ge=1, le=50), db: Session = Depends(get_db)):
    """Returns high-risk and critical-pledge stocks."""
    latest_run = db.query(CombinedAnalysisRun).filter(
        CombinedAnalysisRun.status == "COMPLETED"
    ).order_by(desc(CombinedAnalysisRun.id)).first()

    if not latest_run:
        return []

    return db.query(CombinedStockResult).filter(
        CombinedStockResult.run_id == latest_run.id,
        CombinedStockResult.risk_category.in_(["HIGH", "VERY_HIGH"])
    ).order_by(desc(CombinedStockResult.risk_score)).limit(limit).all()


@router.get("/config", response_model=ScoringWeightsConfigSchema)
def get_scoring_config(db: Session = Depends(get_db)):
    """Retrieves active scoring configuration and dimension weights."""
    orchestrator = CombinedOpportunityOrchestrator(db)
    return orchestrator.get_or_create_default_config()


@router.put("/config", response_model=ScoringWeightsConfigSchema)
def update_scoring_config(payload: UpdateScoringConfigSchema, db: Session = Depends(get_db)):
    """Updates scoring weights and risk thresholds with strict normalization validation."""
    orchestrator = CombinedOpportunityOrchestrator(db)
    cfg = orchestrator.get_or_create_default_config()

    if payload.technical_weight is not None:
        cfg.technical_weight = payload.technical_weight
    if payload.fundamental_weight is not None:
        cfg.fundamental_weight = payload.fundamental_weight
    if payload.news_weight is not None:
        cfg.news_weight = payload.news_weight
    if payload.ownership_weight is not None:
        cfg.ownership_weight = payload.ownership_weight
    if payload.sector_weight is not None:
        cfg.sector_weight = payload.sector_weight

    # Validate sum
    total_w = round(
        float(cfg.technical_weight) + float(cfg.fundamental_weight) +
        float(cfg.news_weight) + float(cfg.ownership_weight) + float(cfg.sector_weight),
        4
    )
    if total_w != 1.000:
        raise HTTPException(
            status_code=400,
            detail=f"Dimension weights must sum to exactly 1.0 (got {total_w}). Please adjust weights."
        )

    if payload.min_confidence_threshold is not None:
        cfg.min_confidence_threshold = payload.min_confidence_threshold
    if payload.min_valid_modules_required is not None:
        cfg.min_valid_modules_required = payload.min_valid_modules_required
    if payload.bullish_threshold is not None:
        cfg.bullish_threshold = payload.bullish_threshold
    if payload.bearish_threshold is not None:
        cfg.bearish_threshold = payload.bearish_threshold

    cfg.version += 1
    db.commit()
    db.refresh(cfg)
    return cfg


@router.post("/sync-live-news-and-recalculate")
def sync_live_news_and_recalculate(db: Session = Depends(get_db)):
    """
    Crawls live Indian stock news from the net via Google News RSS & AI analysis,
    updates catalyst scores, and recalculates the combined research run.
    """
    from app.news.services.ai_live_news_service import AILiveNewsService
    news_svc = AILiveNewsService(db)
    crawl_result = news_svc.crawl_all_prominent_indian_stocks()

    orchestrator = CombinedOpportunityOrchestrator(db)
    new_run = orchestrator.run_combined_analysis()
    return {
        "status": "SUCCESS",
        "news_crawled": crawl_result,
        "run_uuid": new_run.run_uuid,
        "bullish_count": new_run.bullish_count,
        "bearish_count": new_run.bearish_count,
        "eligible_count": new_run.eligible_count
    }

