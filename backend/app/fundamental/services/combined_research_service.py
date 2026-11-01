from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import date, datetime, timezone
from app.models.screening import ScreeningResult
from app.fundamental.models import FundamentalScore, CombinedResearchResult, FundamentalProfile
from app.fundamental.schemas import CombinedResearchResultSchema
from app.core.logging import logger


class CombinedResearchService:
    """
    Integrates Technical Screener discoveries with Fundamental Analysis.
    Builds the 2x2 Opportunity Matrix and calculates balanced combined scores.
    """

    def __init__(self, db: Session):
        self.db = db

    def compute_combined_for_stock(
        self,
        symbol: str,
        trading_date: Optional[date] = None
    ) -> Optional[CombinedResearchResult]:
        scan_d = trading_date or date.today()

        # 1. Fetch latest technical screening result
        tech_res = self.db.query(ScreeningResult).filter(
            ScreeningResult.symbol == symbol
        ).order_by(desc(ScreeningResult.trading_date)).first()

        # 2. Fetch latest fundamental score
        fund_score = self.db.query(FundamentalScore).filter(
            FundamentalScore.symbol == symbol
        ).order_by(desc(FundamentalScore.score_date)).first()

        has_tech = tech_res is not None and tech_res.final_score is not None
        has_fund = fund_score is not None and fund_score.fundamental_score is not None

        t_score = float(tech_res.final_score) if has_tech else None
        f_score = float(fund_score.fundamental_score) if has_fund else None
        t_risk = float(tech_res.risk_score) if has_tech else None
        f_risk = float(fund_score.fundamental_risk_score) if has_fund else None
        t_conf = float(tech_res.confidence_score) if has_tech else None
        f_conf = float(fund_score.data_confidence_score) if has_fund else None

        # 3. Determine matrix classification and combined score
        key_drivers: List[str] = []
        cautions: List[str] = []

        if not has_tech or not has_fund:
            matrix_cat = "INSUFFICIENT_DATA"
            comb_score = t_score if has_tech else (f_score if has_fund else 0.0)
            comb_risk = t_risk if has_tech else (f_risk if has_fund else 50.0)
            summary = f"Incomplete research profile for {symbol}: Technical or Fundamental analysis pending."
        else:
            comb_score = round((0.50 * t_score) + (0.50 * f_score), 2)
            comb_risk = round((max(t_risk, f_risk) * 0.65) + (((t_risk + f_risk) / 2.0) * 0.35), 2)

            is_tech_strong = t_score >= 65.0
            is_tech_weak = t_score < 50.0
            is_fund_strong = f_score >= 65.0
            is_fund_weak = f_score < 50.0

            if is_tech_strong and is_fund_strong:
                matrix_cat = "TECHNICALLY_STRONG_FUNDAMENTALLY_STRONG"
                summary = f"Institutional High-Conviction: {symbol} demonstrates strong technical breakout/trend momentum backed by robust fundamental balance sheet and earnings quality."
                key_drivers.append("Dual alignment of technical momentum and financial health.")
            elif is_tech_strong and is_fund_weak:
                matrix_cat = "TECHNICALLY_STRONG_FUNDAMENTALLY_WEAK"
                summary = f"Momentum Speculation: {symbol} shows strong price action, but underlying financial fundamentals are fragile. High stop-loss discipline required."
                cautions.append("Fundamentals do not support the aggressive price advance; potential trap or short-term momentum.")
            elif is_tech_weak and is_fund_strong:
                matrix_cat = "TECHNICALLY_WEAK_FUNDAMENTALLY_STRONG"
                summary = f"Value Accumulation Watchlist: {symbol} possesses high-quality business metrics, but technical trend is sideways or depressed. Suitable for patient value accumulation."
                key_drivers.append("Sound long-term fundamentals trading at discounted technical levels.")
            elif is_tech_weak and is_fund_weak:
                matrix_cat = "TECHNICALLY_WEAK_FUNDAMENTALLY_WEAK"
                summary = f"Capital Avoidance: {symbol} exhibits both deteriorating technical price structure and weak fundamental health."
                cautions.append("Both technical and fundamental indicators advise caution.")
            else:
                matrix_cat = "MIXED_SIGNAL"
                summary = f"Neutral / Mixed Setup: {symbol} shows balanced or divergent technical and fundamental signals."

        # Upsert combined result
        existing = self.db.query(CombinedResearchResult).filter(
            CombinedResearchResult.symbol == symbol,
            CombinedResearchResult.trading_date == scan_d
        ).first()

        if existing:
            res = existing
            res.technical_score = t_score
            res.fundamental_score = f_score
            res.combined_score = comb_score
            res.technical_risk_score = t_risk
            res.fundamental_risk_score = f_risk
            res.combined_risk_score = comb_risk
            res.technical_confidence = t_conf
            res.fundamental_confidence = f_conf
            res.matrix_category = matrix_cat
            res.technical_rank_category = tech_res.rank_category if tech_res else None
            res.fundamental_category = fund_score.category if fund_score else None
            res.summary_explanation = summary
            res.key_drivers = key_drivers
            res.cautions = cautions
            res.updated_at = datetime.now(timezone.utc)
        else:
            res = CombinedResearchResult(
                symbol=symbol,
                trading_date=scan_d,
                technical_score=t_score,
                fundamental_score=f_score,
                combined_score=comb_score,
                technical_risk_score=t_risk,
                fundamental_risk_score=f_risk,
                combined_risk_score=comb_risk,
                technical_confidence=t_conf,
                fundamental_confidence=f_conf,
                matrix_category=matrix_cat,
                technical_rank_category=tech_res.rank_category if tech_res else None,
                fundamental_category=fund_score.category if fund_score else None,
                summary_explanation=summary,
                key_drivers=key_drivers,
                cautions=cautions,
                updated_at=datetime.now(timezone.utc)
            )
            self.db.add(res)

        try:
            self.db.commit()
            self.db.refresh(res)
        except Exception as e:
            self.db.rollback()
            logger.error(f"Error persisting combined research for {symbol}: {e}")

        return res

    def get_all_combined_candidates(
        self,
        matrix_category: Optional[str] = None,
        min_combined_score: Optional[float] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[CombinedResearchResult]:
        query = self.db.query(CombinedResearchResult)
        if matrix_category:
            query = query.filter(CombinedResearchResult.matrix_category == matrix_category)
        if min_combined_score is not None:
            query = query.filter(CombinedResearchResult.combined_score >= min_combined_score)

        return query.order_by(desc(CombinedResearchResult.combined_score)).offset(offset).limit(limit).all()

