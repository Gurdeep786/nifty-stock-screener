import os
import re
import logging
import hashlib
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from bs4 import BeautifulSoup
import httpx
from sqlalchemy.orm import Session

from app.news.models import NewsArticle, NewsEvent, CompanyNewsMapping, NewsImpactAnalysis, NewsSource
from app.news.services.deduplication_service import NewsDeduplicationService
from app.news.services.classification_service import NewsClassificationService
from app.news.services.entity_mapping_service import EntityRecognitionAndMappingService
from app.news.services.impact_scoring_service import NewsImpactScoringService
from app.models.stock import Stock

logger = logging.getLogger(__name__)


class AILiveNewsService:
    """
    Live AI News Service:
    - Fetches real-time Indian stock news from Google News RSS & Indian financial portals (100% free, legal, live).
    - Can leverage Google Gemini API if GEMINI_API_KEY is configured.
    - Seamlessly falls back to heuristic AI NLP catalyst scoring (quality, sentiment, transmission channel) with zero external dependencies.
    """

    GOOGLE_NEWS_SEARCH_URL = "https://news.google.com/rss/search?q={query}&hl=en-IN&gl=IN&ceid=IN:en"

    # Known Indian company aliases for precise entity recognition
    COMPANY_SEARCH_NAMES = {
        "RELIANCE": "Reliance Industries stock",
        "TCS": "Tata Consultancy Services TCS stock",
        "INFY": "Infosys stock",
        "HDFCBANK": "HDFC Bank stock",
        "ICICIBANK": "ICICI Bank stock",
        "SBIN": "State Bank of India SBI stock",
        "BHARTIARTL": "Bharti Airtel stock",
        "ITC": "ITC Limited stock",
        "KOTAKBANK": "Kotak Mahindra Bank stock",
        "LT": "Larsen Toubro LT stock",
        "AXISBANK": "Axis Bank stock",
        "TATAMOTORS": "Tata Motors stock",
        "MARUTI": "Maruti Suzuki stock",
        "SUNPHARMA": "Sun Pharma stock",
        "TITAN": "Titan Company stock",
        "BAJFINANCE": "Bajaj Finance stock",
        "NTPC": "NTPC Limited stock",
        "ONGC": "ONGC stock",
        "POWERGRID": "Power Grid Corporation stock",
        "ADANIENT": "Adani Enterprises stock",
        "TATASTEEL": "Tata Steel stock",
        "JSWSTEEL": "JSW Steel stock",
        "COALINDIA": "Coal India stock",
        "M&M": "Mahindra Mahindra stock",
        "HCLTECH": "HCL Technologies stock"
    }

    def __init__(self, db: Session):
        self.db = db
        self.gemini_api_key = os.getenv("GEMINI_API_KEY", "").strip()

    def _ensure_source(self, source_id: str = "GOOGLE_NEWS", name: str = "Google News India", source_type: str = "NEWS_AGGREGATOR", reliability: float = 85.0):
        src = self.db.query(NewsSource).filter(NewsSource.source_id == source_id).first()
        if not src:
            src = NewsSource(
                source_id=source_id,
                name=name,
                source_type=source_type,
                base_url="https://news.google.com",
                reliability_score=reliability,
                is_active=True
            )
            self.db.add(src)
            self.db.commit()
        return src

    def fetch_live_google_rss(self, query: str, limit: int = 15) -> List[Dict[str, Any]]:
        """Fetches live news articles from Google News India RSS for a search query."""
        encoded_query = urllib.parse.quote(query)
        url = self.GOOGLE_NEWS_SEARCH_URL.format(query=encoded_query)

        articles = []
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                }
            )
            with urllib.request.urlopen(req, timeout=8.0) as resp:
                xml_data = resp.read()

            root = ET.fromstring(xml_data)
            items = root.findall(".//item")

            for item in items[:limit]:
                title_elem = item.find("title")
                link_elem = item.find("link")
                pub_elem = item.find("pubDate")
                desc_elem = item.find("description")
                source_elem = item.find("source")

                headline = title_elem.text.strip() if title_elem is not None and title_elem.text else ""
                link = link_elem.text.strip() if link_elem is not None and link_elem.text else ""
                source_name = source_elem.text.strip() if source_elem is not None and source_elem.text else "Google News"
                
                # Clean description html
                raw_desc = desc_elem.text if desc_elem is not None and desc_elem.text else ""
                soup = BeautifulSoup(raw_desc, "html.parser")
                clean_desc = soup.get_text(separator=" ", strip=True)

                pub_date = datetime.now(timezone.utc)
                if pub_elem is not None and pub_elem.text:
                    try:
                        import email.utils
                        parsed = email.utils.parsedate_to_datetime(pub_elem.text)
                        if parsed.tzinfo is None:
                            parsed = parsed.replace(tzinfo=timezone.utc)
                        pub_date = parsed
                    except Exception:
                        pass

                if not headline or not link:
                    continue

                article_hash = hashlib.sha256(f"{headline.lower()}|{link}".encode("utf-8")).hexdigest()

                articles.append({
                    "headline": headline,
                    "summary": clean_desc[:600] if clean_desc else headline,
                    "content": clean_desc,
                    "source_id": "GOOGLE_NEWS",
                    "source_name": source_name,
                    "source_url": link,
                    "author": source_name,
                    "published_at": pub_date,
                    "raw_category": "INDIAN_MARKET",
                    "article_hash": article_hash
                })

        except Exception as e:
            logger.warning(f"Error fetching Google News RSS for query '{query}': {e}")

        return articles

    def analyze_news_quality_with_ai(self, headline: str, summary: str, symbol: Optional[str] = None) -> Dict[str, Any]:
        """
        Evaluates news quality, catalyst impact, sentiment, and transmission channel.
        Uses Gemini API if configured, otherwise uses advanced NLP heuristics.
        """
        # Try Gemini if API Key is available
        if self.gemini_api_key:
            try:
                gemini_res = self._call_gemini_analysis(headline, summary, symbol)
                if gemini_res:
                    return gemini_res
            except Exception as e:
                logger.warning(f"Gemini AI news analysis fallback: {e}")

        # Advanced NLP Rule-Based Heuristic Evaluation
        text = f"{headline} {summary}".lower()

        # Sentiment Analysis
        pos_words = ["rises", "gain", "surges", "profit up", "growth", "dividend", "order win", "beat", "expansion", "buy", "target price", "outperform", "bullish", "record high"]
        neg_words = ["falls", "slips", "drops", "loss", "penalty", "sebi notice", "probe", "downgrade", "debt concern", "exit", "weak", "sell", "bearish", "restructuring"]

        pos_score = sum(1 for w in pos_words if w in text)
        neg_score = sum(1 for w in neg_words if w in text)

        if pos_score > neg_score:
            sentiment = "POSITIVE"
            sentiment_score = min(0.9, 0.4 + (pos_score * 0.15))
        elif neg_score > pos_score:
            sentiment = "NEGATIVE"
            sentiment_score = max(-0.9, -0.4 - (neg_score * 0.15))
        else:
            sentiment = "NEUTRAL"
            sentiment_score = 0.0

        # Catalyst & Transmission Channel
        transmission_channel = "Operational & Market Conditions"
        category = "INDIAN_MARKET"
        quality = "MEDIUM"
        impact_score = 50.0

        if any(w in text for w in ["q1", "q2", "q3", "q4", "results", "net profit", "revenue", "ebitda", "earnings"]):
            category = "FINANCIAL_RESULTS"
            transmission_channel = "Quarterly Financial Performance & Margin Guidance"
            quality = "HIGH"
            impact_score = 80.0
        elif any(w in text for w in ["dividend", "bonus", "buyback", "split", "merger", "acquisition", "deal"]):
            category = "CORPORATE_ACTION"
            transmission_channel = "Direct Shareholder Value Creation & Capital Allocation"
            quality = "HIGH"
            impact_score = 85.0
        elif any(w in text for w in ["sebi", "rbi", "order", "circular", "compliance", "penalty", "investigation"]):
            category = "REGULATORY"
            transmission_channel = "Regulatory Compliance & Capital Markets Governance"
            quality = "HIGH"
            impact_score = 75.0
        elif any(w in text for w in ["contract", "order win", "crore order", "capex", "new plant"]):
            category = "COMPANY_SPECIFIC"
            transmission_channel = "Revenue Visibility & Order Book Accretion"
            quality = "HIGH"
            impact_score = 75.0

        return {
            "quality": quality,
            "category": category,
            "sentiment": sentiment,
            "sentiment_score": sentiment_score,
            "impact_score": impact_score,
            "transmission_channel": transmission_channel,
            "ai_source": "Gemini_AI" if self.gemini_api_key else "NLP_Rule_Engine"
        }

    def _call_gemini_analysis(self, headline: str, summary: str, symbol: Optional[str]) -> Optional[Dict[str, Any]]:
        """Calls Google Gemini API for news analysis if key is configured."""
        try:
            prompt = f"""You are a senior equity research analyst specializing in Indian equities (NSE/BSE).
Analyze this news item for {symbol or 'Indian Listed Companies'}:
Headline: {headline}
Summary: {summary}

Respond ONLY in JSON format:
{{
  "quality": "HIGH" | "MEDIUM" | "LOW",
  "category": "FINANCIAL_RESULTS" | "COMPANY_SPECIFIC" | "CORPORATE_ACTION" | "REGULATORY" | "INDIAN_MARKET",
  "sentiment": "POSITIVE" | "NEGATIVE" | "NEUTRAL" | "MIXED",
  "sentiment_score": float between -1.0 and 1.0,
  "impact_score": float between 0 and 100,
  "transmission_channel": "short explanation of financial transmission channel"
}}"""
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={self.gemini_api_key}"
            headers = {"Content-Type": "application/json"}
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"}
            }
            with httpx.Client(timeout=10.0) as client:
                res = client.post(url, headers=headers, json=payload)
                if res.status_code == 200:
                    import json
                    resp_json = res.json()
                    text_out = resp_json["candidates"][0]["content"]["parts"][0]["text"]
                    data = json.loads(text_out)
                    data["ai_source"] = "Gemini_Flash"
                    return data
        except Exception as e:
            logger.warning(f"Gemini API execution error: {e}")
        return None

    def ingest_live_articles_for_symbol(self, symbol: str, limit: int = 10) -> List[NewsArticle]:
        """Fetches live web news for a specific stock symbol and saves to DB."""
        clean_sym = symbol.strip().upper()
        search_query = self.COMPANY_SEARCH_NAMES.get(clean_sym, f"{clean_sym} stock india when:7d")
        
        self._ensure_source()
        raw_articles = self.fetch_live_google_rss(search_query, limit=limit)
        saved_articles = []

        stock_obj = self.db.query(Stock).filter(Stock.symbol == clean_sym).first()
        company_name = stock_obj.company_name if stock_obj else clean_sym

        for a in raw_articles:
            existing = self.db.query(NewsArticle).filter(NewsArticle.source_url == a["source_url"]).first()
            if existing:
                # Ensure mapping exists
                m_existing = self.db.query(CompanyNewsMapping).filter(
                    CompanyNewsMapping.article_id == existing.id,
                    CompanyNewsMapping.symbol == clean_sym
                ).first()
                if not m_existing:
                    ai_eval = self.analyze_news_quality_with_ai(existing.headline, existing.summary, clean_sym)
                    new_map = CompanyNewsMapping(
                        article_id=existing.id,
                        symbol=clean_sym,
                        company_name=company_name,
                        relationship_type="DIRECT",
                        impact_direction="VERY_POSITIVE" if ai_eval["sentiment"] == "POSITIVE" else ("VERY_NEGATIVE" if ai_eval["sentiment"] == "NEGATIVE" else "NEUTRAL"),
                        impact_magnitude=ai_eval["impact_score"],
                        confidence=85.0,
                        reasoning=f"Identified corporate news from web: {existing.headline}",
                        transmission_channel=ai_eval["transmission_channel"],
                        expected_duration="SHORT_TERM"
                    )
                    self.db.add(new_map)
                    self.db.commit()
                saved_articles.append(existing)
                continue

            # Process new article with AI
            ai_eval = self.analyze_news_quality_with_ai(a["headline"], a["summary"], clean_sym)

            event, _ = NewsDeduplicationService.find_or_create_event(self.db, a)
            article = NewsArticle(
                event_id=event.id if event else None,
                source_id="GOOGLE_NEWS",
                headline=a["headline"],
                summary=a["summary"],
                content=a["content"],
                source_url=a["source_url"],
                author=a["author"],
                published_at=a["published_at"],
                retrieved_at=datetime.now(timezone.utc),
                event_date=a["published_at"].date(),
                category=ai_eval["category"],
                sentiment=ai_eval["sentiment"],
                sentiment_score=ai_eval["sentiment_score"],
                importance_score=ai_eval["impact_score"],
                freshness_status="BREAKING",
                article_hash=a["article_hash"]
            )
            self.db.add(article)
            self.db.flush()

            # Create Company News Mapping
            mapping = CompanyNewsMapping(
                article_id=article.id,
                event_id=event.id if event else None,
                symbol=clean_sym,
                company_name=company_name,
                relationship_type="DIRECT",
                impact_direction="VERY_POSITIVE" if ai_eval["sentiment"] == "POSITIVE" else ("VERY_NEGATIVE" if ai_eval["sentiment"] == "NEGATIVE" else "NEUTRAL"),
                impact_magnitude=ai_eval["impact_score"],
                confidence=85.0,
                reasoning=f"AI Catalyst Analysis: {a['headline']}",
                transmission_channel=ai_eval["transmission_channel"],
                expected_duration="SHORT_TERM"
            )
            self.db.add(mapping)

            # Impact analysis
            impact_analysis = NewsImpactScoringService.evaluate_article_impact(
                article=article,
                source_reliability=85.0,
                mapped_companies_count=1
            )
            impact_analysis.article_id = article.id
            self.db.add(impact_analysis)

            self.db.commit()
            saved_articles.append(article)

        return saved_articles

    def crawl_all_prominent_indian_stocks(self, symbols: Optional[List[str]] = None) -> Dict[str, Any]:
        """Crawls live web news across prominent NIFTY stocks and broad market queries."""
        target_symbols = symbols or list(self.COMPANY_SEARCH_NAMES.keys())[:15]
        total_fetched = 0
        total_saved = 0

        # 1. Fetch general Indian stock market RSS
        general_queries = [
            "NSE NIFTY 50 Indian stock market news",
            "SEBI regulatory decisions corporate announcements India",
            "NIFTY 500 quarterly results dividend earnings"
        ]
        for q in general_queries:
            articles = self.fetch_live_google_rss(q, limit=8)
            for a in articles:
                existing = self.db.query(NewsArticle).filter(NewsArticle.source_url == a["source_url"]).first()
                if not existing:
                    ai_eval = self.analyze_news_quality_with_ai(a["headline"], a["summary"])
                    event, _ = NewsDeduplicationService.find_or_create_event(self.db, a)
                    art = NewsArticle(
                        event_id=event.id if event else None,
                        source_id="GOOGLE_NEWS",
                        headline=a["headline"],
                        summary=a["summary"],
                        content=a["content"],
                        source_url=a["source_url"],
                        author=a["author"],
                        published_at=a["published_at"],
                        retrieved_at=datetime.now(timezone.utc),
                        event_date=a["published_at"].date(),
                        category=ai_eval["category"],
                        sentiment=ai_eval["sentiment"],
                        sentiment_score=ai_eval["sentiment_score"],
                        importance_score=ai_eval["impact_score"],
                        freshness_status="BREAKING",
                        article_hash=a["article_hash"]
                    )
                    self.db.add(art)
                    self.db.flush()

                    # Automated mapping based on title
                    mappings = EntityRecognitionAndMappingService.generate_all_mappings(
                        headline=a["headline"],
                        summary=a["summary"],
                        category=ai_eval["category"],
                        sentiment=ai_eval["sentiment"],
                        db=self.db
                    )
                    for m in mappings:
                        self.db.add(CompanyNewsMapping(
                            article_id=art.id,
                            symbol=m["symbol"],
                            company_name=m.get("company_name"),
                            relationship_type=m["relationship_type"],
                            impact_direction=m["impact_direction"],
                            impact_magnitude=m["impact_magnitude"],
                            confidence=m["confidence"],
                            reasoning=m["reasoning"],
                            transmission_channel=m.get("transmission_channel") or ai_eval["transmission_channel"],
                            expected_duration=m.get("expected_duration", "SHORT_TERM")
                        ))
                    self.db.commit()
                    total_saved += 1
                total_fetched += 1

        # 2. Fetch specific stock news
        for sym in target_symbols:
            try:
                res = self.ingest_live_articles_for_symbol(sym, limit=5)
                total_saved += len(res)
                total_fetched += len(res)
            except Exception as e:
                self.db.rollback()
                logger.warning(f"Error crawling live news for {sym}: {e}")

        return {
            "status": "SUCCESS",
            "symbols_crawled": target_symbols,
            "total_articles_fetched": total_fetched,
            "total_articles_saved": total_saved
        }

