from typing import Dict, Any, List, Optional
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.score import TechnicalScore
from app.models.screening import ScreeningResult, ScreeningRun
from app.fundamental.models import FundamentalScore
from app.news.models import CompanyNewsMapping, NewsArticle, TriFactorResearchResult


class TriFactorResearchService:
    def __init__(self, db: Session):
        self.db = db

    def compute_tri_factor_for_stock(self, symbol: str, target_date: Optional[date] = None) -> TriFactorResearchResult:
        """
        Synthesizes Technical, Fundamental, and News signals for a stock on a specific date.
        Never forces agreement; transparently explains conflicting evidence.
        """
        clean_sym = symbol.strip().upper()
        eff_date = target_date or date.today()

        # 1. Technical Signals
        tech_score_val = None
        tech_trend_val = None

        # Look up latest technical screening result
        latest_screen = self.db.query(ScreeningResult).join(ScreeningRun).filter(
            ScreeningResult.symbol == clean_sym
        ).order_by(ScreeningRun.run_date.desc()).first()

        if latest_screen:
            tech_score_val = float(latest_screen.final_score) if latest_screen.final_score is not None else None
            tech_trend_val = latest_screen.rank_category or "NEUTRAL"
        else:
            # Fallback to TechnicalScore
            tech_rec = self.db.query(TechnicalScore).filter(
                TechnicalScore.symbol == clean_sym
            ).order_by(TechnicalScore.trading_date.desc()).first()
            if tech_rec and tech_rec.technical_opportunity_score is not None:
                tech_score_val = float(tech_rec.technical_opportunity_score)
                tech_trend_val = "EVALUATED"

        # 2. Fundamental Signals
        fund_score_val = None
        fund_cat_val = None

        fund_rec = self.db.query(FundamentalScore).filter(
            FundamentalScore.symbol == clean_sym
        ).order_by(FundamentalScore.score_date.desc()).first()

        if fund_rec:
            fund_score_val = float(fund_rec.fundamental_score) if fund_rec.fundamental_score is not None else None
            fund_cat_val = fund_rec.category or "UNRATED"

        # 3. News & Intelligence Signals
        # Retrieve recent mapped news articles
        mappings = self.db.query(CompanyNewsMapping).join(NewsArticle).filter(
            CompanyNewsMapping.symbol == clean_sym
        ).order_by(NewsArticle.published_at.desc()).limit(10).all()

        active_count = len(mappings)
        news_score_val = 50.0
        news_sentiment_val = "NEUTRAL"

        if active_count > 0:
            avg_mag = sum(float(m.impact_magnitude) for m in mappings) / active_count
            pos_count = sum(1 for m in mappings if "POSITIVE" in m.impact_direction)
            neg_count = sum(1 for m in mappings if "NEGATIVE" in m.impact_direction)

            if pos_count > neg_count:
                news_sentiment_val = "POSITIVE"
                news_score_val = min(100.0, 50.0 + (avg_mag * 0.40))
            elif neg_count > pos_count:
                news_sentiment_val = "NEGATIVE"
                news_score_val = max(0.0, 50.0 - (avg_mag * 0.40))
            else:
                news_sentiment_val = "MIXED"
                news_score_val = 50.0

        # 4. Alignment & Synthesis Logic
        alignment = "MIXED_EVIDENCE"
        rationale = ""
        conviction = 50.0
        risks = ""

        # Defaults if components missing
        t_high = tech_score_val is not None and tech_score_val >= 60.0
        t_low = tech_score_val is not None and tech_score_val < 45.0
        f_high = fund_score_val is not None and fund_score_val >= 60.0
        f_low = fund_score_val is not None and fund_score_val < 45.0
        n_pos = news_sentiment_val == "POSITIVE"
        n_neg = news_sentiment_val == "NEGATIVE"

        if t_high and f_high and n_pos:
            alignment = "TRIPLE_BULLISH_ALIGNMENT"
            conviction = round(min(100.0, (tech_score_val * 0.4) + (fund_score_val * 0.4) + (news_score_val * 0.2)), 1)
            rationale = (
                f"High-conviction triple expansion. Robust technical momentum ({tech_score_val:.1f}) is fully "
                f"substantiated by strong fundamental balance sheet quality ({fund_score_val:.1f}) and supportive "
                f"corporate news flow ({news_sentiment_val}). Highest statistical probability of sustained trend."
            )
            risks = "Broad market macro pullbacks or unexpected changes in regulatory policy."

        elif t_low and f_low and n_neg:
            alignment = "TRIPLE_BEARISH_ALIGNMENT"
            conviction = 85.0
            rationale = (
                f"Triple breakdown across all three research dimensions. Weak technical structure ({tech_score_val or 'N/A'}) "
                f"mirrors deteriorating fundamental metrics ({fund_score_val or 'N/A'}) and adverse news headwinds. "
                f"Strict avoidance or short candidate."
            )
            risks = "Short-covering bounce or sudden unexpected government tariff protection."

        elif t_high and (f_low or n_neg):
            alignment = "SPECULATIVE_MOMENTUM_DIVERGENCE"
            conviction = 45.0
            rationale = (
                f"Speculative momentum anomaly. Technical indicators signal bullish strength ({tech_score_val:.1f}), "
                f"yet fundamental health ({fund_score_val or 'N/A'}) and news sentiment ({news_sentiment_val}) are "
                f"weak or negative. Risk of bull-trap or sharp multiple contraction."
            )
            risks = "Technical momentum may exhaust quickly without earnings growth backing."

        elif not t_high and f_high and not n_neg:
            alignment = "VALUE_CONSOLIDATION"
            conviction = 70.0
            rationale = (
                f"Institutional value accumulation setup. Superior fundamental health ({fund_score_val:.1f}) and clean "
                f"catalyst backdrop, while technical price action ({tech_score_val or 'N/A'}) remains in basing / consolidation. "
                f"Favorable asymmetric risk-reward for swing investors awaiting a technical breakout trigger."
            )
            risks = "Extended consolidation phase testing investor patience."

        elif t_low and n_pos and news_score_val >= 70.0:
            alignment = "CONTRARIAN_CATALYST"
            conviction = 60.0
            rationale = (
                f"Emerging catalyst divergence. Technical price action is currently depressed, but significant "
                f"positive news impact ({news_score_val:.1f}) could spark a trend reversal. "
                f"Requires breakout above 20 EMA for confirmation."
            )
            risks = "Market may ignore near-term catalyst if broader sector sentiment remains bearish."

        else:
            alignment = "MIXED_EVIDENCE"
            conviction = 50.0
            rationale = (
                f"Mixed signals across technical ({tech_score_val or 'N/A'}), fundamental ({fund_score_val or 'N/A'}), "
                f"and news ({news_sentiment_val}) dimensions. Prudent to await clearer multi-factor convergence."
            )
            risks = "Directional uncertainty and choppy sideways price discovery."

        # Save or update TriFactorResearchResult
        existing = self.db.query(TriFactorResearchResult).filter(
            TriFactorResearchResult.symbol == clean_sym,
            TriFactorResearchResult.trading_date == eff_date
        ).first()

        if existing:
            existing.technical_score = tech_score_val
            existing.technical_trend = tech_trend_val
            existing.fundamental_score = fund_score_val
            existing.fundamental_category = fund_cat_val
            existing.news_impact_score = news_score_val
            existing.news_sentiment = news_sentiment_val
            existing.active_news_count = active_count
            existing.tri_factor_alignment = alignment
            existing.combined_conviction_score = conviction
            existing.synthesis_rationale = rationale
            existing.key_risks = risks
            existing.updated_at = datetime.now(timezone.utc)
            saved_res = existing
        else:
            saved_res = TriFactorResearchResult(
                symbol=clean_sym,
                trading_date=eff_date,
                technical_score=tech_score_val,
                technical_trend=tech_trend_val,
                fundamental_score=fund_score_val,
                fundamental_category=fund_cat_val,
                news_impact_score=news_score_val,
                news_sentiment=news_sentiment_val,
                active_news_count=active_count,
                tri_factor_alignment=alignment,
                combined_conviction_score=conviction,
                synthesis_rationale=rationale,
                key_risks=risks
            )
            self.db.add(saved_res)

        self.db.commit()
        return saved_res
