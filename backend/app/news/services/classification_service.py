import re
from typing import Dict, Any, Tuple
from datetime import datetime, timezone

# Keywords for Category Classification
CATEGORY_KEYWORDS = {
    "FINANCIAL_RESULTS": [
        "q1", "q2", "q3", "q4", "quarterly results", "financial results", "net profit",
        "ebitda", "revenue rises", "revenue drops", "pat up", "pat falls", "earnings",
        "profit surges", "profit declines", "margin expands", "margin contracts"
    ],
    "CORPORATE_ACTION": [
        "dividend", "bonus issue", "stock split", "buyback", "rights issue", "merger",
        "acquisition", "demerger", "amalgamation", "stake sale", "block deal"
    ],
    "REGULATORY": [
        "sebi", "rbi circular", "cci approval", "penalty", "show cause notice",
        "regulatory approval", "insider trading", "investigation", "enforcement directorate"
    ],
    "ECONOMIC_POLICY": [
        "repo rate", "mpc", "fiscal deficit", "gdp growth", "cpi inflation", "wpi inflation",
        "union budget", "gst collection", "customs duty", "subsidies", "disinvestment"
    ],
    "COMMODITY": [
        "crude oil", "brent", "wti", "natural gas", "gold prices", "silver",
        "copper", "steel prices", "iron ore", "opec", "refining margin"
    ],
    "GEOPOLITICAL": [
        "sanctions", "tariff", "war", "conflict", "middle east", "red sea", "russia",
        "ukraine", "shipping disruption", "trade pact", "fta", "diplomatic"
    ],
    "GLOBAL_MARKET": [
        "federal reserve", "fed rate", "wall street", "nasdaq", "s&p 500", "us 10-year yield",
        "dollar index", "dxy", "ecb", "china stimulus", "bank of japan"
    ],
    "SECTOR_SPECIFIC": [
        "banking sector", "it sector", "auto sales", "real estate demand", "pharma exports",
        "telecom tariffs", "fmcg consumption", "cement demand", "capital goods"
    ],
    "COMPANY_SPECIFIC": [
        "order win", "contract", "resignation", "ceo appointed", "management change",
        "factory shutdown", "capacity expansion", "new plant", "product launch"
    ]
}

# Contextual Sentiment Dictionaries
STRONG_NEGATIVE_SIGNALS = [
    "profit drops", "profit falls", "profit declines", "profit slumps", "loss widens",
    "revenue declines", "margin compression", "guidance cut", "downgrade", "penalty",
    "investigation", "default", "bankruptcy", "debt stress", "frauds", "scam",
    "fired", "resigns abruptly", "plant shut", "fire breaks out", "strike", "ban",
    "anti-dumping duty imposed", "rate hike", "high inflation", "supply disruption"
]

STRONG_POSITIVE_SIGNALS = [
    "profit jumps", "profit surges", "profit zooms", "profit rises", "net profit up",
    "revenue beats", "margin expands", "guidance upgrade", "upgrade", "order win",
    "bags order", "secures contract", "secures order", "secures mega order", "mega order",
    "order worth", "bags mega order", "debt free", "debt reduction", "capacity expansion",
    "clearance received", "approval granted", "rate cut", "record sales", "turnaround",
    "bonus issue", "dividend declared", "buyback announced"
]

UNCERTAIN_SIGNALS = [
    "may consider", "likely to", "uncertain impact", "clarification sought", "rumour",
    "unconfirmed reports", "monitoring situation", "remains cautious", "awaits clarity"
]


class NewsClassificationService:
    @classmethod
    def classify_category(cls, headline: str, summary: str = "", default_hint: str = "INDIAN_MARKET") -> str:
        """Determines the most accurate news category among the 10 standard classifications."""
        combined_text = f"{headline} {summary}".lower()

        # Check in order of specificity
        for cat in [
            "FINANCIAL_RESULTS", "CORPORATE_ACTION", "REGULATORY", "COMMODITY",
            "GEOPOLITICAL", "GLOBAL_MARKET", "ECONOMIC_POLICY", "COMPANY_SPECIFIC",
            "SECTOR_SPECIFIC"
        ]:
            for kw in CATEGORY_KEYWORDS[cat]:
                if kw in combined_text:
                    return cat

        return default_hint if default_hint else "INDIAN_MARKET"

    @classmethod
    def analyze_sentiment(cls, headline: str, summary: str = "") -> Tuple[str, float]:
        """
        Calculates context-aware sentiment classification and score (-1.00 to +1.00).
        Distinguishes mixed results and uncertain forward-looking statements.
        """
        text = f"{headline} {summary}".lower()

        neg_matches = sum(1 for phrase in STRONG_NEGATIVE_SIGNALS if phrase in text)
        pos_matches = sum(1 for phrase in STRONG_POSITIVE_SIGNALS if phrase in text)
        unc_matches = sum(1 for phrase in UNCERTAIN_SIGNALS if phrase in text)

        # 1. Check for Mixed Signals (e.g. Sales Up, Profit Down)
        if pos_matches >= 1 and neg_matches >= 1:
            return "MIXED", 0.0

        # 2. Check for Uncertain Signals
        if unc_matches >= 1 and pos_matches == 0 and neg_matches == 0:
            return "UNCERTAIN", 0.0

        # 3. Explicit Negative
        if neg_matches > pos_matches:
            score = -min(1.0, 0.40 + (neg_matches * 0.25))
            return "NEGATIVE", round(score, 2)

        # 4. Explicit Positive
        if pos_matches > neg_matches:
            score = min(1.0, 0.40 + (pos_matches * 0.25))
            return "POSITIVE", round(score, 2)

        return "NEUTRAL", 0.0

    @classmethod
    def calculate_importance(cls, category: str, source_type: str, headline: str) -> float:
        """Calculates news importance score (0-100) based on material financial/regulatory impact."""
        base_score = 50.0

        if category in ["FINANCIAL_RESULTS", "REGULATORY", "CORPORATE_ACTION"]:
            base_score += 25.0
        elif category in ["ECONOMIC_POLICY", "GEOPOLITICAL", "COMMODITY"]:
            base_score += 15.0

        if source_type in ["REGULATORY", "OFFICIAL_DISCLOSURE"]:
            base_score += 15.0

        # Keyword boosts for massive contracts / actions
        lower_head = headline.lower()
        if any(w in lower_head for w in ["bags order", "crore", "merger", "bonus", "buyback"]):
            base_score += 10.0

        return min(100.0, max(10.0, base_score))

    @classmethod
    def get_freshness_status(cls, published_at: datetime) -> str:
        """Evaluates article freshness based on elapsed hours."""
        now = datetime.now(timezone.utc)
        if published_at.tzinfo is None:
            published_at = published_at.replace(tzinfo=timezone.utc)
        
        diff_hours = (now - published_at).total_seconds() / 3600.0
        if diff_hours < 6.0:
            return "BREAKING"
        elif diff_hours < 24.0:
            return "DEVELOPING"
        elif diff_hours < 72.0:
            return "COMPLETED"
        else:
            return "ARCHIVED"
