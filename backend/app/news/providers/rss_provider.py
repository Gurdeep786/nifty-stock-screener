import hashlib
import logging
from datetime import datetime, timezone
import email.utils
from typing import List, Dict, Any, Optional
import xml.etree.ElementTree as ET
import httpx
from bs4 import BeautifulSoup
from app.news.providers.base import BaseNewsProvider

logger = logging.getLogger(__name__)

INDIAN_RSS_FEEDS = [
    {
        "source_id": "ECONOMIC_TIMES",
        "name": "The Economic Times",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 85.0,
        "url": "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms",
        "category": "INDIAN_MARKET"
    },
    {
        "source_id": "ET_COMPANIES",
        "name": "ET Corporate & Earnings",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 86.0,
        "url": "https://economictimes.indiatimes.com/news/company/corporate-trends/rssfeeds/2143429.cms",
        "category": "COMPANY_SPECIFIC"
    },
    {
        "source_id": "LIVEMINT",
        "name": "Livemint Markets",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 88.0,
        "url": "https://www.livemint.com/rss/markets",
        "category": "INDIAN_MARKET"
    },
    {
        "source_id": "LIVEMINT_COMPANIES",
        "name": "Livemint Companies",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 88.0,
        "url": "https://www.livemint.com/rss/companies",
        "category": "COMPANY_SPECIFIC"
    },
    {
        "source_id": "BUSINESS_STANDARD",
        "name": "Business Standard Companies",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 87.0,
        "url": "https://www.business-standard.com/rss/companies-101.rss",
        "category": "COMPANY_SPECIFIC"
    },
    {
        "source_id": "BS_MARKETS",
        "name": "Business Standard Markets",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 87.0,
        "url": "https://www.business-standard.com/rss/markets-106.rss",
        "category": "INDIAN_MARKET"
    },
    {
        "source_id": "MONEYCONTROL",
        "name": "Moneycontrol Markets",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 84.0,
        "url": "https://www.moneycontrol.com/rss/marketreports.xml",
        "category": "INDIAN_MARKET"
    },
    {
        "source_id": "MONEYCONTROL_BIZ",
        "name": "Moneycontrol Business",
        "source_type": "FINANCIAL_MEDIA",
        "reliability": 84.0,
        "url": "https://www.moneycontrol.com/rss/business.xml",
        "category": "INDIAN_MARKET"
    }
]


class IndianFinancialRSSProvider(BaseNewsProvider):
    def __init__(self, feed_config: Optional[Dict[str, Any]] = None):
        self.config = feed_config or INDIAN_RSS_FEEDS[0]

    @property
    def provider_id(self) -> str:
        return self.config["source_id"]

    @property
    def provider_name(self) -> str:
        return self.config["name"]

    @property
    def source_type(self) -> str:
        return self.config["source_type"]

    @property
    def reliability_score(self) -> float:
        return float(self.config["reliability"])

    def _clean_html(self, html_text: str) -> str:
        if not html_text:
            return ""
        try:
            soup = BeautifulSoup(html_text, "html.parser")
            return soup.get_text(separator=" ", strip=True)
        except Exception:
            return html_text.strip()

    def _parse_pub_date(self, date_str: str) -> datetime:
        if not date_str:
            return datetime.now(timezone.utc)
        try:
            parsed = email.utils.parsedate_to_datetime(date_str)
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed
        except Exception:
            return datetime.now(timezone.utc)

    def fetch_articles(self, limit: int = 50) -> List[Dict[str, Any]]:
        url = self.config.get("url")
        if not url:
            return []

        articles = []
        try:
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
            }
            with httpx.Client(timeout=8.0, follow_redirects=True) as client:
                resp = client.get(url, headers=headers)
                if resp.status_code != 200:
                    logger.warning(f"Failed to fetch RSS from {url}: status {resp.status_code}")
                    return []
                xml_content = resp.content

            root = ET.fromstring(xml_content)
            channel = root.find("channel")
            items = channel.findall("item") if channel is not None else root.findall("item")

            for item in items[:limit]:
                title_elem = item.find("title")
                link_elem = item.find("link")
                desc_elem = item.find("description")
                pub_elem = item.find("pubDate")
                guid_elem = item.find("guid")

                headline = self._clean_html(title_elem.text) if title_elem is not None and title_elem.text else ""
                source_url = (link_elem.text if link_elem is not None and link_elem.text else "") or \
                             (guid_elem.text if guid_elem is not None and guid_elem.text else "")
                raw_summary = self._clean_html(desc_elem.text) if desc_elem is not None and desc_elem.text else ""
                published_at = self._parse_pub_date(pub_elem.text if pub_elem is not None else "")

                if not headline or not source_url:
                    continue

                article_hash = hashlib.sha256(f"{headline.lower()}|{source_url}".encode("utf-8")).hexdigest()

                articles.append({
                    "source_id": self.provider_id,
                    "source_name": self.provider_name,
                    "headline": headline,
                    "summary": raw_summary[:800],
                    "content": raw_summary,
                    "source_url": source_url,
                    "author": self.provider_name,
                    "published_at": published_at,
                    "raw_category": self.config.get("category", "INDIAN_MARKET"),
                    "article_hash": article_hash
                })

        except Exception as e:
            logger.warning(f"Error fetching RSS for {self.provider_id} ({url}): {e}")

        return articles

