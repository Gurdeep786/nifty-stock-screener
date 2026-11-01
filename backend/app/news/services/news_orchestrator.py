import logging
from datetime import datetime, timezone, date
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session

from app.news.models import (
    NewsSource, NewsArticle, NewsEvent, CompanyNewsMapping,
    SectorNewsMapping, NewsImpactAnalysis, NewsIngestionLog
)
from app.news.providers.rss_provider import IndianFinancialRSSProvider, INDIAN_RSS_FEEDS
from app.news.providers.global_provider import GlobalMacroProvider, GLOBAL_MACRO_FEEDS
from app.news.services.deduplication_service import NewsDeduplicationService
from app.news.services.classification_service import NewsClassificationService
from app.news.services.entity_mapping_service import EntityRecognitionAndMappingService
from app.news.services.impact_scoring_service import NewsImpactScoringService
from app.news.services.global_event_service import GlobalEventService
from app.news.services.tri_factor_research_service import TriFactorResearchService

logger = logging.getLogger(__name__)


class NewsOrchestrator:
    def __init__(self, db: Session):
        self.db = db
        self.tri_factor_service = TriFactorResearchService(db)

    def _ensure_sources_registered(self):
        """Ensures all configured news sources exist in the database."""
        all_sources = INDIAN_RSS_FEEDS + GLOBAL_MACRO_FEEDS
        for s in all_sources:
            existing = self.db.query(NewsSource).filter(NewsSource.source_id == s["source_id"]).first()
            if not existing:
                new_src = NewsSource(
                    source_id=s["source_id"],
                    name=s["name"],
                    source_type=s["source_type"],
                    base_url=s.get("url"),
                    reliability_score=s.get("reliability", 80.0),
                    is_active=True
                )
                self.db.add(new_src)
        self.db.commit()

    def process_and_save_article(self, raw_article: Dict[str, Any]) -> Optional[NewsArticle]:
        """
        Processes a single raw article: deduplication/clustering, classification,
        entity mapping, and multi-dimensional impact scoring.
        """
        source_url = raw_article.get("source_url")
        if not source_url:
            return None

        # Check if URL already ingested
        existing = self.db.query(NewsArticle).filter(NewsArticle.source_url == source_url).first()
        if existing:
            return existing

        headline = raw_article["headline"]
        summary = raw_article.get("summary", "")
        content = raw_article.get("content", "")
        source_id = raw_article["source_id"]
        pub_date = raw_article["published_at"]
        if pub_date.tzinfo is None:
            pub_date = pub_date.replace(tzinfo=timezone.utc)
        event_date = pub_date.date()

        # 1. Deduplication and Event Clustering
        event, is_new_event = NewsDeduplicationService.find_or_create_event(self.db, raw_article)

        # 2. Classification & Sentiment
        cat = NewsClassificationService.classify_category(headline, summary, raw_article.get("raw_category", "INDIAN_MARKET"))
        sentiment, sentiment_score = NewsClassificationService.analyze_sentiment(headline, summary)
        
        source_rec = self.db.query(NewsSource).filter(NewsSource.source_id == source_id).first()
        source_type = source_rec.source_type if source_rec else "FINANCIAL_MEDIA"
        reliability = float(source_rec.reliability_score) if source_rec else 80.0

        importance = NewsClassificationService.calculate_importance(cat, source_type, headline)
        freshness = NewsClassificationService.get_freshness_status(pub_date)

        # 3. Create NewsArticle
        article = NewsArticle(
            event_id=event.id if event else None,
            source_id=source_id,
            headline=headline,
            summary=summary,
            content=content,
            source_url=source_url,
            author=raw_article.get("author", source_id),
            published_at=pub_date,
            retrieved_at=datetime.now(timezone.utc),
            event_date=event_date,
            category=cat,
            sentiment=sentiment,
            sentiment_score=sentiment_score,
            importance_score=importance,
            freshness_status=freshness,
            article_hash=raw_article.get("article_hash", "")
        )
        self.db.add(article)
        self.db.flush()

        # 4. Entity Recognition & Multi-Tier Transmission Mapping
        mappings_data = EntityRecognitionAndMappingService.generate_all_mappings(
            headline=headline,
            summary=summary,
            category=cat,
            sentiment=sentiment,
            db=self.db
        )

        created_mappings = []
        affected_symbols = set()
        for m in mappings_data:
            mapping = CompanyNewsMapping(
                article_id=article.id,
                event_id=event.id if event else None,
                symbol=m["symbol"],
                company_name=m.get("company_name"),
                relationship_type=m["relationship_type"],
                impact_direction=m["impact_direction"],
                impact_magnitude=m["impact_magnitude"],
                confidence=m["confidence"],
                reasoning=m["reasoning"],
                transmission_channel=m.get("transmission_channel"),
                expected_duration=m.get("expected_duration", "SHORT_TERM")
            )
            self.db.add(mapping)
            created_mappings.append(mapping)
            affected_symbols.add(m["symbol"])

        # 5. Impact Analysis
        impact_analysis = NewsImpactScoringService.evaluate_article_impact(
            article=article,
            source_reliability=reliability,
            mapped_companies_count=len(created_mappings)
        )
        impact_analysis.article_id = article.id
        self.db.add(impact_analysis)

        self.db.commit()

        # 6. Recompute Tri-Factor Research Result for affected symbols
        for sym in affected_symbols:
            try:
                self.tri_factor_service.compute_tri_factor_for_stock(sym, target_date=event_date)
            except Exception as e:
                logger.warning(f"Error computing Tri-Factor for {sym}: {e}")

        return article

    def run_live_ingestion(self, max_per_feed: int = 15) -> Dict[str, Any]:
        """Runs news collection across Indian and global providers."""
        self._ensure_sources_registered()
        GlobalEventService.seed_or_update_global_events(self.db)

        total_fetched = 0
        total_inserted = 0
        total_duplicates = 0
        total_errors = 0

        # 1. Indian Feeds
        for feed in INDIAN_RSS_FEEDS:
            provider = IndianFinancialRSSProvider(feed)
            try:
                articles = provider.fetch_articles(limit=max_per_feed)
                total_fetched += len(articles)
                for a in articles:
                    existing = self.db.query(NewsArticle).filter(NewsArticle.source_url == a["source_url"]).first()
                    if existing:
                        total_duplicates += 1
                        continue
                    try:
                        saved = self.process_and_save_article(a)
                        if saved:
                            total_inserted += 1
                    except Exception as save_err:
                        self.db.rollback()
                        logger.warning(f"Failed to save Indian article {a.get('headline')}: {save_err}")
            except Exception as e:
                self.db.rollback()
                logger.error(f"Error ingesting from {feed['source_id']}: {e}")
                total_errors += 1

        # 2. Global Feeds
        for feed in GLOBAL_MACRO_FEEDS:
            provider = GlobalMacroProvider(feed)
            try:
                articles = provider.fetch_articles(limit=max_per_feed)
                total_fetched += len(articles)
                for a in articles:
                    existing = self.db.query(NewsArticle).filter(NewsArticle.source_url == a["source_url"]).first()
                    if existing:
                        total_duplicates += 1
                        continue
                    try:
                        saved = self.process_and_save_article(a)
                        if saved:
                            total_inserted += 1
                    except Exception as save_err:
                        self.db.rollback()
                        logger.warning(f"Failed to save global article {a.get('headline')}: {save_err}")
            except Exception as e:
                self.db.rollback()
                logger.error(f"Error ingesting global feed {feed['source_id']}: {e}")
                total_errors += 1

        # Log run
        log = NewsIngestionLog(
            source_id="ALL_FEEDS",
            articles_fetched=total_fetched,
            articles_inserted=total_inserted,
            duplicates_skipped=total_duplicates,
            errors_count=total_errors,
            status="SUCCESS" if total_errors == 0 else "PARTIAL"
        )
        self.db.add(log)
        self.db.commit()

        return {
            "articles_fetched": total_fetched,
            "articles_inserted": total_inserted,
            "duplicates_skipped": total_duplicates,
            "errors_count": total_errors
        }

