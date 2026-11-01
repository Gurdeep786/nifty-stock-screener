import re
import hashlib
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.news.models import NewsArticle, NewsEvent


class NewsDeduplicationService:
    @staticmethod
    def _tokenize(text: str) -> set:
        """Tokenize text into lowercase alphanumeric words, filtering common stop-words."""
        if not text:
            return set()
        stop_words = {
            "a", "an", "the", "in", "on", "at", "for", "to", "of", "and", "or",
            "is", "are", "was", "were", "by", "with", "from", "as", "it", "its",
            "that", "this", "be", "has", "have", "had", "will", "would", "about"
        }
        words = re.findall(r"[a-z0-9]+", text.lower())
        return {w for w in words if w not in stop_words and len(w) > 2}

    @classmethod
    def calculate_jaccard_similarity(cls, text_a: str, text_b: str) -> float:
        """Computes Jaccard similarity index between two texts (0.0 to 1.0)."""
        tokens_a = cls._tokenize(text_a)
        tokens_b = cls._tokenize(text_b)
        if not tokens_a or not tokens_b:
            return 0.0
        intersection = tokens_a.intersection(tokens_b)
        union = tokens_a.union(tokens_b)
        return len(intersection) / len(union) if union else 0.0

    @classmethod
    def find_or_create_event(
        cls,
        db: Session,
        article_data: Dict[str, Any],
        similarity_threshold: float = 0.50
    ) -> Tuple[NewsEvent, bool]:
        """
        Finds an existing matching NewsEvent for the article within a 48-hour window,
        or creates a new unique NewsEvent.
        Returns (NewsEvent, is_new_event).
        """
        headline = article_data["headline"]
        pub_date = article_data["published_at"]
        raw_category = article_data.get("raw_category", "INDIAN_MARKET")

        # Query recent events published within +/- 48 hours
        candidate_events = db.query(NewsEvent).order_by(NewsEvent.last_updated_at.desc()).limit(100).all()

        best_event = None
        best_sim = 0.0

        for event in candidate_events:
            sim = cls.calculate_jaccard_similarity(headline, event.title)
            if sim > best_sim:
                best_sim = sim
                best_event = event

        if best_event and best_sim >= similarity_threshold:
            # Cluster under existing event
            best_event.article_count += 1
            last_dt = best_event.last_updated_at
            if last_dt is not None:
                if last_dt.tzinfo is None:
                    last_dt = last_dt.replace(tzinfo=timezone.utc)
                if pub_date.tzinfo is None:
                    pub_date = pub_date.replace(tzinfo=timezone.utc)
                if pub_date > last_dt:
                    best_event.last_updated_at = pub_date
            return best_event, False
        else:
            # Create a brand new unique NewsEvent or attach to existing hash
            event_hash = hashlib.sha256(f"{headline.lower()}|{pub_date.isoformat()}".encode("utf-8")).hexdigest()[:16]
            event_uuid_str = f"EVT-{event_hash}"
            existing_event = db.query(NewsEvent).filter(NewsEvent.event_uuid == event_uuid_str).first()
            if existing_event:
                existing_event.article_count += 1
                return existing_event, False

            new_event = NewsEvent(
                event_uuid=event_uuid_str,
                title=headline,
                event_category=raw_category,
                first_published_at=pub_date,
                last_updated_at=pub_date,
                article_count=1,
                is_breaking=True,
                significance_score=50.0
            )
            db.add(new_event)
            db.flush()
            return new_event, True
