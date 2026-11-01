from typing import Dict, Any, List, Optional
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session

from app.models.score import TechnicalScore
from app.models.screening import ScreeningResult, ScreeningRun
from app.fundamental.models import FundamentalScore
from app.news.models import TriFactorResearchResult, NewsArticle, CompanyNewsMapping
from app.ownership.models import OwnershipScore, QuadFactorResearchResult


class QuadFactorResearchService:
    def __init__(self, db: Session):
        self.db = db

    def compute_quad_factor_for_stock(self, symbol: str, target_date: Optional[date] = None) -> QuadFactorResearchResult:
        clean_sym = symbol.strip().upper()
        eff_date = target_date or date.today()

        # 1. Technical Score
        tech_score = None
        latest_screen = self.db.query(ScreeningResult).join(ScreeningRun).filter(
            ScreeningResult.symbol == clean_sym
        ).order_by(ScreeningRun.run_date.desc()).first()

        if latest_screen and latest_screen.final_score is not None:
            tech_score = float(latest_screen.final_score)
        else:
            tech_rec = self.db.query(TechnicalScore).filter(
                TechnicalScore.symbol == clean_sym
            ).order_by(TechnicalScore.trading_date.desc()).first()
            if tech_rec and tech_rec.technical_opportunity_score is not None:
                tech_score = float(tech_rec.technical_opportunity_score)

        # 2. Fundamental Score
        fund_score = None
        fund_rec = self.db.query(FundamentalScore).filter(
            FundamentalScore.symbol == clean_sym
        ).order_by(FundamentalScore.score_date.desc()).first()
        if fund_rec and fund_rec.fundamental_score is not None:
            fund_score = float(fund_rec.fundamental_score)

        # 3. News Impact Score
        news_score = 50.0
        news_sentiment = "NEUTRAL"
        mappings = self.db.query(CompanyNewsMapping).join(NewsArticle).filter(
            CompanyNewsMapping.symbol == clean_sym
        ).limit(10).all()
        if mappings:
            pos_c = sum(1 for m in mappings if "POSITIVE" in m.impact_direction)
            neg_c = sum(1 for m in mappings if "NEGATIVE" in m.impact_direction)
            if pos_c > neg_c:
                news_sentiment = "POSITIVE"
                news_score = 75.0
            elif neg_c > pos_c:
                news_sentiment = "NEGATIVE"
                news_score = 30.0

        # 4. Ownership Score
        owner_score = None
        owner_rec = self.db.query(OwnershipScore).filter(
            OwnershipScore.symbol == clean_sym
        ).order_by(OwnershipScore.score_date.desc()).first()
        if owner_rec and owner_rec.ownership_score is not None:
            owner_score = float(owner_rec.ownership_score)

        # Quad Factor Synthesis Logic
        t_high = tech_score is not None and tech_score >= 60.0
        t_low = tech_score is not None and tech_score < 45.0
        f_high = fund_score is not None and fund_score >= 60.0
        f_low = fund_score is not None and fund_score < 45.0
        n_pos = news_sentiment == "POSITIVE"
        n_neg = news_sentiment == "NEGATIVE"
        o_high = owner_score is not None and owner_score >= 65.0
        o_low = owner_score is not None and owner_score < 45.0

        alignment = "MIXED_EVIDENCE"
        conviction = 50.0
        rationale = ""
        risks = ""

        if t_high and f_high and n_pos and o_high:
            alignment = "QUAD_FACTOR_BULLISH_CONVERGENCE"
            conviction = round((tech_score * 0.3) + (fund_score * 0.3) + (owner_score * 0.25) + (news_score * 0.15), 1)
            rationale = (
                f"Full 4-pillar institutional alignment. Robust technical momentum ({tech_score:.1f}) is supported "
                f"by superior balance sheet fundamentals ({fund_score:.1f}), strong institutional accumulation "
                f"({owner_score:.1f}), and positive catalyst news flow. Highest statistical conviction."
            )
            risks = "Systemic macroeconomic headwinds or unexpected sector-wide regulatory interventions."

        elif not t_high and f_high and o_high and not n_neg:
            alignment = "INSTITUTIONAL_ACCUMULATION_IN_VALUE"
            conviction = 75.0
            rationale = (
                f"Smart money accumulation in consolidation. Institutional investors are actively building stakes "
                f"({owner_score:.1f}) in a fundamentally sound enterprise ({fund_score:.1f}) while technical price "
                f"action remains in basing ({tech_score or 'N/A'}). Favorable asymmetric entry."
            )
            risks = "Extended consolidation phase testing investor patience before breakout."

        elif t_high and (o_low or f_low):
            alignment = "DISTRIBUTION_BULL_TRAP"
            conviction = 40.0
            rationale = (
                f"Distribution warning / Bull-trap anomaly. Technical indicators signal upward momentum ({tech_score:.1f}), "
                f"yet smart money institutional ownership ({owner_score or 'N/A'}) and fundamental metrics ({fund_score or 'N/A'}) "
                f"indicate distribution or structural weakness. Elevated risk of sharp reversal."
            )
            risks = "Vulnerable to sudden institutional selling and multiple derating."

        elif t_low and f_low and n_neg and o_low:
            alignment = "QUAD_FACTOR_BEARISH_BREAKDOWN"
            conviction = 90.0
            rationale = (
                f"Complete 4-factor structural breakdown. Price downtrend ({tech_score or 'N/A'}), deteriorating financials "
                f"({fund_score or 'N/A'}), adverse news headlines, and ongoing institutional exits ({owner_score or 'N/A'}) confirm distribution."
            )
            risks = "Oversold technical short-covering bounces."

        elif t_low and o_high and f_high:
            alignment = "CONTRARIAN_INSTITUTIONAL_ENTRY"
            conviction = 65.0
            rationale = (
                f"Institutional contrarian divergence. Technical price is depressed ({tech_score or 'N/A'}), but foreign "
                f"and domestic institutions are aggressively buying dips ({owner_score:.1f}) backed by solid fundamentals ({fund_score:.1f})."
            )
            risks = "Requires confirmation of moving average trend reversal before high-leverage entry."

        else:
            alignment = "MIXED_EVIDENCE"
            conviction = 50.0
            rationale = (
                f"Cross-factor divergence across Technical ({tech_score or 'N/A'}), Fundamental ({fund_score or 'N/A'}), "
                f"News ({news_sentiment}), and Ownership ({owner_score or 'N/A'}). Awaiting multi-factor resolution."
            )
            risks = "Choppy directional volatility and conflicting market signals."

        # Save or update QuadFactorResearchResult
        existing = self.db.query(QuadFactorResearchResult).filter(
            QuadFactorResearchResult.symbol == clean_sym,
            QuadFactorResearchResult.trading_date == eff_date
        ).first()

        if existing:
            existing.technical_score = tech_score
            existing.fundamental_score = fund_score
            existing.news_impact_score = news_score
            existing.ownership_score = owner_score
            existing.quad_alignment = alignment
            existing.conviction_score = conviction
            existing.synthesis_rationale = rationale
            existing.key_risks = risks
            existing.updated_at = datetime.now(timezone.utc)
            saved_res = existing
        else:
            saved_res = QuadFactorResearchResult(
                symbol=clean_sym,
                trading_date=eff_date,
                technical_score=tech_score,
                fundamental_score=fund_score,
                news_impact_score=news_score,
                ownership_score=owner_score,
                quad_alignment=alignment,
                conviction_score=conviction,
                synthesis_rationale=rationale,
                key_risks=risks
            )
            self.db.add(saved_res)

        self.db.commit()
        return saved_res

