from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session
from typing import Optional, List
from datetime import date, datetime

from app.core.database import get_db
from app.news.models import (
    NewsArticle, NewsEvent, CompanyNewsMapping, SectorNewsMapping,
    GlobalEvent, NewsImpactAnalysis, TriFactorResearchResult
)
from app.news.schemas import (
    NewsDashboardResponseSchema, NewsFeedResponseSchema,
    NewsArticleDetailSchema, NewsArticleSummarySchema,
    NewsEventSchema, GlobalEventSchema, StockNewsIntelligenceSchema,
    TriFactorMatrixResponseSchema, TriFactorResultSchema
)
from app.news.services.news_orchestrator import NewsOrchestrator
from app.news.services.global_event_service import GlobalEventService
from app.news.services.summarization_service import NewsSummarizationService
from app.news.services.tri_factor_research_service import TriFactorResearchService
from app.models.stock import Stock

router = APIRouter()


@router.get("/dashboard", response_model=NewsDashboardResponseSchema)
def get_news_dashboard(db: Session = Depends(get_db)):
    """Provides market intelligence dashboard overview with macro developments and sector trends."""
    # Ensure global events exist
    global_events = db.query(GlobalEvent).order_by(GlobalEvent.event_date.desc()).all()
    if not global_events:
        global_events = GlobalEventService.seed_or_update_global_events(db)

    # Breaking events
    breaking_events = db.query(NewsEvent).filter(
        NewsEvent.is_breaking == True
    ).order_by(NewsEvent.last_updated_at.desc()).limit(6).all()

    # Recent articles
    recent_articles = db.query(NewsArticle).order_by(NewsArticle.published_at.desc()).limit(15).all()
    feed_summaries = []
    for a in recent_articles:
        syms = [m.symbol for m in a.company_mappings]
        feed_summaries.append(
            NewsArticleSummarySchema(
                id=a.id,
                event_id=a.event_id,
                source_id=a.source_id,
                source_name=a.source_rel.name if a.source_rel else a.source_id,
                headline=a.headline,
                summary=a.summary,
                source_url=a.source_url,
                author=a.author,
                published_at=a.published_at,
                event_date=a.event_date,
                category=a.category,
                sentiment=a.sentiment,
                sentiment_score=float(a.sentiment_score),
                importance_score=float(a.importance_score),
                freshness_status=a.freshness_status,
                mapped_symbols=syms
            )
        )

    # Sector trends
    sector_names = [
        "Oil & Gas", "Information Technology", "Banking & Financials",
        "Automobile", "Capital Goods", "Consumer Goods", "Metals & Mining"
    ]
    sector_trends = []
    for s_name in sector_names:
        s_mappings = db.query(CompanyNewsMapping).join(NewsArticle).filter(
            CompanyNewsMapping.reasoning.ilike(f"%{s_name}%") |
            CompanyNewsMapping.transmission_channel.ilike(f"%{s_name}%")
        ).all()
        pos_c = sum(1 for m in s_mappings if "POSITIVE" in m.impact_direction)
        neg_c = sum(1 for m in s_mappings if "NEGATIVE" in m.impact_direction)
        neu_c = max(0, len(s_mappings) - pos_c - neg_c)
        net_sent = 0.0
        if len(s_mappings) > 0:
            net_sent = round((pos_c - neg_c) / len(s_mappings), 2)
        top_driver = "Macro economic policy & supply chain shifts"
        if "Oil" in s_name:
            top_driver = "Brent crude price volatility and OPEC supply policy"
        elif "Tech" in s_name or "IT" in s_name:
            top_driver = "US Fed interest rate & enterprise discretionary spend"
        elif "Capital" in s_name:
            top_driver = "National Infrastructure Pipeline execution"

        sector_trends.append({
            "sector": s_name,
            "positive_count": pos_c,
            "negative_count": neg_c,
            "neutral_count": neu_c,
            "net_sentiment": net_sent,
            "top_driver": top_driver,
            "affected_stocks": list({m.symbol for m in s_mappings})[:5]
        })

    # Market sentiment summary
    all_art_count = db.query(NewsArticle).count()
    pos_arts = db.query(NewsArticle).filter(NewsArticle.sentiment == "POSITIVE").count()
    neg_arts = db.query(NewsArticle).filter(NewsArticle.sentiment == "NEGATIVE").count()
    overall_score = 50.0
    if all_art_count > 0:
        overall_score = round(50.0 + (((pos_arts - neg_arts) / all_art_count) * 40.0), 1)

    return {
        "breaking_events": breaking_events,
        "global_macro_events": global_events,
        "sector_trends": sector_trends,
        "recent_feed": feed_summaries,
        "market_sentiment_summary": {
            "overall_sentiment_score": overall_score,
            "positive_articles": pos_arts,
            "negative_articles": neg_arts,
            "total_articles": all_art_count,
            "market_state": "BULLISH_CATALYST" if overall_score > 60 else ("BEARISH_HEADWIND" if overall_score < 45 else "BALANCED")
        }
    }


@router.get("/feed", response_model=NewsFeedResponseSchema)
def get_news_feed(
    search: Optional[str] = None,
    symbol: Optional[str] = None,
    category: Optional[str] = None,
    sentiment: Optional[str] = None,
    freshness: Optional[str] = None,
    as_of_date: Optional[date] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """Filterable, searchable, and historical as-of-date news feed."""
    q = db.query(NewsArticle)

    if as_of_date:
        q = q.filter(NewsArticle.event_date <= as_of_date)

    if symbol:
        clean_sym = symbol.strip().upper()
        q = q.join(CompanyNewsMapping).filter(CompanyNewsMapping.symbol == clean_sym)

    if category:
        q = q.filter(NewsArticle.category == category)

    if sentiment:
        q = q.filter(NewsArticle.sentiment == sentiment)

    if freshness:
        q = q.filter(NewsArticle.freshness_status == freshness)

    if search:
        search_fmt = f"%{search.strip()}%"
        q = q.filter(NewsArticle.headline.ilike(search_fmt) | NewsArticle.summary.ilike(search_fmt))

    total = q.count()
    articles = q.order_by(NewsArticle.published_at.desc()).offset((page - 1) * limit).limit(limit).all()

    summaries = []
    for a in articles:
        syms = [m.symbol for m in a.company_mappings]
        summaries.append(
            NewsArticleSummarySchema(
                id=a.id,
                event_id=a.event_id,
                source_id=a.source_id,
                source_name=a.source_rel.name if a.source_rel else a.source_id,
                headline=a.headline,
                summary=a.summary,
                source_url=a.source_url,
                author=a.author,
                published_at=a.published_at,
                event_date=a.event_date,
                category=a.category,
                sentiment=a.sentiment,
                sentiment_score=float(a.sentiment_score),
                importance_score=float(a.importance_score),
                freshness_status=a.freshness_status,
                mapped_symbols=syms
            )
        )

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "articles": summaries
    }


@router.get("/article/{article_id}", response_model=NewsArticleDetailSchema)
def get_article_detail(article_id: int, db: Session = Depends(get_db)):
    """Returns full article details, impact analysis, and mapped companies."""
    article = db.query(NewsArticle).filter(NewsArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="News article not found")
    return article


@router.get("/events", response_model=List[NewsEventSchema])
def get_news_events(limit: int = 25, db: Session = Depends(get_db)):
    """Returns clustered unique news events with linked articles."""
    events = db.query(NewsEvent).order_by(NewsEvent.last_updated_at.desc()).limit(limit).all()
    res = []
    for e in events:
        arts = [
            NewsArticleSummarySchema(
                id=a.id,
                event_id=a.event_id,
                source_id=a.source_id,
                source_name=a.source_rel.name if a.source_rel else a.source_id,
                headline=a.headline,
                summary=a.summary,
                source_url=a.source_url,
                author=a.author,
                published_at=a.published_at,
                event_date=a.event_date,
                category=a.category,
                sentiment=a.sentiment,
                sentiment_score=float(a.sentiment_score),
                importance_score=float(a.importance_score),
                freshness_status=a.freshness_status,
                mapped_symbols=[m.symbol for m in a.company_mappings]
            )
            for a in e.articles[:5]
        ]
        res.append(
            NewsEventSchema(
                id=e.id,
                event_uuid=e.event_uuid,
                title=e.title,
                event_category=e.event_category,
                first_published_at=e.first_published_at,
                last_updated_at=e.last_updated_at,
                article_count=e.article_count,
                primary_sector=e.primary_sector,
                primary_symbol=e.primary_symbol,
                is_breaking=e.is_breaking,
                significance_score=float(e.significance_score),
                ai_summary=e.ai_summary,
                articles=arts
            )
        )
    return res


@router.get("/global-events", response_model=List[GlobalEventSchema])
def get_global_events(db: Session = Depends(get_db)):
    """Returns global macroeconomic events and transmission channels."""
    events = db.query(GlobalEvent).order_by(GlobalEvent.event_date.desc()).all()
    if not events:
        events = GlobalEventService.seed_or_update_global_events(db)
    return events


@router.get("/stock/{symbol}", response_model=StockNewsIntelligenceSchema)
def get_stock_news_intelligence(symbol: str, db: Session = Depends(get_db)):
    """Returns company-specific news dossier, corporate actions, and AI synthesis."""
    clean_sym = symbol.strip().upper()
    stock = db.query(Stock).filter(Stock.symbol == clean_sym).first()
    company_name = stock.company_name if stock else clean_sym

    mappings = db.query(CompanyNewsMapping).filter(CompanyNewsMapping.symbol == clean_sym).all()
    article_ids = [m.article_id for m in mappings]

    articles = db.query(NewsArticle).filter(NewsArticle.id.in_(article_ids)).order_by(NewsArticle.published_at.desc()).all() if article_ids else []

    pos_c = sum(1 for a in articles if a.sentiment == "POSITIVE")
    neg_c = sum(1 for a in articles if a.sentiment == "NEGATIVE")
    net_score = 0.0
    if articles:
        net_score = round(sum(float(a.sentiment_score) for a in articles) / len(articles), 2)

    net_sent = "POSITIVE" if net_score > 0.15 else ("NEGATIVE" if net_score < -0.15 else "NEUTRAL")

    latest_catalyst = articles[0].headline if articles else None

    # Structured AI Synthesis
    if articles:
        synthesis = NewsSummarizationService.generate_structured_summary(articles[0], mappings)
    else:
        synthesis = {
            "what_happened": f"No recent material corporate announcements or breaking news recorded for {clean_sym}.",
            "why_it_matters": "Operating in a normal disclosure cycle without material catalyst disruption.",
            "business_impact": "Baseline operations proceed in accordance with previously reported quarterly financials.",
            "market_reaction": "Price action driven primarily by technical factors and broader market beta.",
            "risks_and_uncertainties": "Standard market and competitive industry dynamics apply.",
            "source_reference": None
        }

    return {
        "symbol": clean_sym,
        "company_name": company_name,
        "active_articles_count": len(articles),
        "net_sentiment": net_sent,
        "net_sentiment_score": net_score,
        "latest_catalyst": latest_catalyst,
        "ai_synthesis": synthesis,
        "articles": articles
    }


@router.get("/tri-factor", response_model=TriFactorMatrixResponseSchema)
def get_tri_factor_matrix(
    alignment: Optional[str] = None,
    limit: int = Query(500, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    """Returns Tri-Factor Research results synthesizing Technical, Fundamental, and News signals."""
    q = db.query(TriFactorResearchResult)
    if alignment and alignment != "ALL":
        q = q.filter(TriFactorResearchResult.tri_factor_alignment == alignment)

    candidates = q.order_by(TriFactorResearchResult.combined_conviction_score.desc()).limit(limit).all()

    # If empty, calculate for available symbols
    if not candidates:
        tf_service = TriFactorResearchService(db)
        symbols = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "LT", "ITC", "ONGC", "INDIGO", "ASIANPAINT", "TATASTEEL"]
        for sym in symbols:
            try:
                tf_service.compute_tri_factor_for_stock(sym)
            except Exception:
                pass
        q = db.query(TriFactorResearchResult)
        if alignment and alignment != "ALL":
            q = q.filter(TriFactorResearchResult.tri_factor_alignment == alignment)
        candidates = q.order_by(TriFactorResearchResult.combined_conviction_score.desc()).limit(limit).all()

    # Distribution counts
    dist = {
        "TRIPLE_BULLISH_ALIGNMENT": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "TRIPLE_BULLISH_ALIGNMENT").count(),
        "TRIPLE_BEARISH_ALIGNMENT": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "TRIPLE_BEARISH_ALIGNMENT").count(),
        "SPECULATIVE_MOMENTUM_DIVERGENCE": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "SPECULATIVE_MOMENTUM_DIVERGENCE").count(),
        "VALUE_CONSOLIDATION": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "VALUE_CONSOLIDATION").count(),
        "CONTRARIAN_CATALYST": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "CONTRARIAN_CATALYST").count(),
        "MIXED_EVIDENCE": db.query(TriFactorResearchResult).filter(TriFactorResearchResult.tri_factor_alignment == "MIXED_EVIDENCE").count(),
    }

    return {
        "total": len(candidates),
        "alignment_distribution": dist,
        "candidates": candidates
    }


@router.post("/ingest")
def trigger_news_ingestion(
    background_tasks: BackgroundTasks,
    max_per_feed: int = Query(15, ge=5, le=50),
    db: Session = Depends(get_db)
):
    """Triggers news collection across Indian financial and global macro feeds."""
    orchestrator = NewsOrchestrator(db)
    result = orchestrator.run_live_ingestion(max_per_feed=max_per_feed)
    return {
        "status": "COMPLETED",
        "message": "News ingestion and impact analysis completed.",
        "metrics": result
    }


@router.post("/fetch-live-web")
def fetch_live_web_news(
    symbols: Optional[List[str]] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Crawls live news from the web via Google News RSS & Indian financial portals,
    uses AI/Gemini to evaluate quality, catalysts & transmission channels, and saves to DB.
    """
    from app.news.services.ai_live_news_service import AILiveNewsService
    service = AILiveNewsService(db)
    result = service.crawl_all_prominent_indian_stocks(symbols=symbols)
    return result


@router.post("/ai-analyze-stock")
def live_ai_analyze_stock(
    symbol: str = Query(..., description="Indian stock symbol (e.g. TCS, NTPC, RELIANCE)"),
    db: Session = Depends(get_db)
):
    """
    Fetches real-time web news specifically for this stock and executes live AI catalyst analysis.
    """
    from app.news.services.ai_live_news_service import AILiveNewsService
    service = AILiveNewsService(db)
    clean_sym = symbol.strip().upper()
    articles = service.ingest_live_articles_for_symbol(clean_sym, limit=10)
    return {
        "status": "SUCCESS",
        "symbol": clean_sym,
        "total_articles": len(articles),
        "articles": [
            {
                "headline": a.headline,
                "summary": a.summary,
                "sentiment": a.sentiment,
                "sentiment_score": a.sentiment_score,
                "importance_score": a.importance_score,
                "source_name": a.source_name,
                "source_url": a.source_url,
                "published_at": a.published_at.isoformat() if a.published_at else None
            }
            for a in articles
        ]
    }

