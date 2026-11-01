import uuid
from typing import Dict, Any, List, Optional, Tuple
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

# Type alias for module data tuple
Tuple_Module_Data = Tuple[
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Dict[str, Any]
]

from app.models.stock import Stock
from app.models.score import TechnicalScore
from app.models.screening import ScreeningResult
from app.models.indicator import TechnicalIndicator
from app.fundamental.models import FundamentalProfile, FundamentalScore, FundamentalMetrics
from app.news.models import CompanyNewsMapping, NewsArticle, TriFactorResearchResult
from app.ownership.models import ShareholdingPattern, OwnershipScore
from app.combined.models import (
    CombinedScoringConfiguration,
    CombinedAnalysisRun,
    CombinedStockResult
)
from app.combined.services.sector_adapter import NullSectorAnalysisAdapter
from app.combined.services.confidence_service import DataConfidenceService
from app.combined.services.risk_service import IndependentRiskService
from app.combined.services.scoring_service import CombinedScoringService
from app.combined.services.explanation_service import AIResearchExplanationService
from app.core.logging import logger


class CombinedOpportunityOrchestrator:
    """
    Coordinates multi-module ingestion, quantitative synthesis, risk evaluation,
    explainability generation, and historical snapshot recording.
    """

    def __init__(self, db: Session):
        self.db = db
        self.sector_adapter = NullSectorAnalysisAdapter()

    def get_or_create_default_config(self) -> CombinedScoringConfiguration:
        config = self.db.query(CombinedScoringConfiguration).filter(
            CombinedScoringConfiguration.config_name == "DEFAULT"
        ).first()
        if not config:
            config = CombinedScoringConfiguration(
                config_name="DEFAULT",
                version=1,
                is_active=True,
                technical_weight=0.300,
                fundamental_weight=0.300,
                news_weight=0.200,
                ownership_weight=0.200,
                sector_weight=0.000,
                min_confidence_threshold=40.0,
                min_valid_modules_required=2,
                bullish_threshold=65.0,
                bearish_threshold=40.0,
                risk_threshold_low=25.0,
                risk_threshold_moderate=50.0,
                risk_threshold_high=75.0
            )
            self.db.add(config)
            self.db.commit()
            self.db.refresh(config)
        return config

    def extract_stock_module_data(
        self,
        symbol: str,
        as_of_date: date
    ) -> Tuple_Module_Data:
        clean_sym = symbol.strip().upper()

        # 1. Technical Data
        tech_query = self.db.query(TechnicalScore).filter(
            TechnicalScore.symbol == clean_sym,
            TechnicalScore.trading_date <= as_of_date
        ).order_by(desc(TechnicalScore.trading_date)).first()

        tech_ind = self.db.query(TechnicalIndicator).filter(
            TechnicalIndicator.symbol == clean_sym,
            TechnicalIndicator.trading_date <= as_of_date
        ).order_by(desc(TechnicalIndicator.trading_date)).first()

        tech_data = None
        if tech_query:
            tech_data = {
                "available": True,
                "trading_date": tech_query.trading_date,
                "technical_opportunity_score": float(tech_query.technical_opportunity_score),
                "trend_score": float(tech_query.trend_score),
                "momentum_score": float(tech_query.momentum_score),
                "liquidity_score": float(tech_query.liquidity_score),
                "breakout_score": float(tech_query.breakout_score),
                "risk_score": float(tech_query.risk_score),
                "current_price": float(tech_ind.close_price) if tech_ind and tech_ind.close_price else 100.0,
                "rsi_14": float(tech_ind.rsi_14) if tech_ind and tech_ind.rsi_14 else None,
                "atr_pct": float(tech_ind.atr_pct) if tech_ind and tech_ind.atr_pct else None,
                "trend_direction": "BULLISH" if float(tech_query.trend_score) > 60 else ("BEARISH" if float(tech_query.trend_score) < 40 else "SIDEWAYS"),
                "is_breakout": float(tech_query.breakout_score) >= 70.0,
                "liquidity_tier": "HIGH" if float(tech_query.liquidity_score) > 60 else "MEDIUM"
            }

        # 2. Fundamental Data
        fund_query = self.db.query(FundamentalScore).filter(
            FundamentalScore.symbol == clean_sym,
            FundamentalScore.score_date <= as_of_date
        ).order_by(desc(FundamentalScore.score_date)).first()

        fund_metrics = self.db.query(FundamentalMetrics).filter(
            FundamentalMetrics.symbol == clean_sym,
            FundamentalMetrics.statement_date <= as_of_date
        ).order_by(desc(FundamentalMetrics.statement_date)).first()

        fund_data = None
        if fund_query:
            fund_data = {
                "available": True,
                "statement_date": fund_metrics.statement_date if fund_metrics else fund_query.score_date,
                "fundamental_score": float(fund_query.fundamental_score),
                "fundamental_risk_score": float(fund_query.fundamental_risk_score),
                "category": fund_query.category,
                "roe": float(fund_metrics.roe) if fund_metrics and fund_metrics.roe else None,
                "roce": float(fund_metrics.roce) if fund_metrics and fund_metrics.roce else None,
                "revenue_growth_yoy": float(fund_metrics.revenue_growth_yoy) if fund_metrics and fund_metrics.revenue_growth_yoy else None,
                "net_profit_growth_yoy": float(fund_metrics.net_profit_growth_yoy) if fund_metrics and fund_metrics.net_profit_growth_yoy else None,
                "debt_to_equity": float(fund_metrics.debt_to_equity) if fund_metrics and fund_metrics.debt_to_equity else None,
                "interest_coverage": float(fund_metrics.interest_coverage) if fund_metrics and fund_metrics.interest_coverage else None,
                "operating_cash_flow_crore": float(fund_metrics.operating_cash_flow_crore) if fund_metrics and fund_metrics.operating_cash_flow_crore else None,
                "net_profit_crore": float(fund_metrics.net_profit_crore) if fund_metrics and fund_metrics.net_profit_crore else None,
                "operating_margin": float(fund_metrics.operating_margin) if fund_metrics and fund_metrics.operating_margin else None,
                "net_profit_margin": float(fund_metrics.net_profit_margin) if fund_metrics and fund_metrics.net_profit_margin else None
            }

        # 3. News Data
        news_query = self.db.query(CompanyNewsMapping).join(NewsArticle).filter(
            CompanyNewsMapping.symbol == clean_sym,
            NewsArticle.event_date <= as_of_date
        ).order_by(desc(NewsArticle.published_at)).first()

        tri_factor = self.db.query(TriFactorResearchResult).filter(
            TriFactorResearchResult.symbol == clean_sym,
            TriFactorResearchResult.trading_date <= as_of_date
        ).order_by(desc(TriFactorResearchResult.trading_date)).first()

        news_data = None
        if news_query and news_query.article_rel:
            art = news_query.article_rel
            news_data = {
                "available": True,
                "latest_headline": art.headline,
                "category": art.category,
                "sentiment": art.sentiment,
                "sentiment_score": float(art.sentiment_score),
                "news_impact_score": float(tri_factor.news_impact_score) if tri_factor and tri_factor.news_impact_score else (75.0 if art.sentiment in ["POSITIVE", "VERY_POSITIVE"] else (25.0 if art.sentiment in ["NEGATIVE", "VERY_NEGATIVE"] else 50.0)),
                "published_at": art.published_at
            }
        elif tri_factor and tri_factor.news_impact_score:
            news_data = {
                "available": True,
                "latest_headline": "Macro & Sector Intelligence",
                "category": "MACRO",
                "sentiment": tri_factor.news_sentiment or "NEUTRAL",
                "sentiment_score": 0.0,
                "news_impact_score": float(tri_factor.news_impact_score),
                "published_at": None
            }

        # 4. Ownership Data
        own_score = self.db.query(OwnershipScore).filter(
            OwnershipScore.symbol == clean_sym,
            OwnershipScore.score_date <= as_of_date
        ).order_by(desc(OwnershipScore.score_date)).first()

        shareholding = self.db.query(ShareholdingPattern).filter(
            ShareholdingPattern.symbol == clean_sym,
            ShareholdingPattern.filing_date <= as_of_date
        ).order_by(desc(ShareholdingPattern.filing_date)).first()

        own_data = None
        if own_score or shareholding:
            own_data = {
                "available": True,
                "filing_date": shareholding.filing_date if shareholding else (own_score.score_date if own_score else None),
                "ownership_score": float(own_score.ownership_score) if own_score else 50.0,
                "ownership_risk_score": float(own_score.ownership_risk_score) if own_score else 30.0,
                "fii_change_pp": float(own_score.fii_change_pp_qoq) if own_score else 0.0,
                "dii_change_pp": float(own_score.dii_change_pp_qoq) if own_score else 0.0,
                "consecutive_fii_accumulation_quarters": own_score.fii_consecutive_quarters if own_score else 0,
                "foreign_flow_category": own_score.foreign_flow_category if own_score else "STABLE",
                "promoter_holding": float(shareholding.promoter_holding) if shareholding else 50.0,
                "fii_holding": float(shareholding.fii_holding) if shareholding else 20.0,
                "dii_holding": float(shareholding.dii_holding) if shareholding else 15.0,
                "promoter_pledged_pct": float(shareholding.promoter_pledged_pct) if shareholding else 0.0,
                "promoter_pledged_total_pct": float(shareholding.promoter_pledged_total_pct) if shareholding else 0.0,
                "promoter_pledge_status": own_score.promoter_pledge_status if own_score else "NO_PLEDGE"
            }

        # 5. Sector Data (Null Adapter)
        sector_data = self.sector_adapter.get_sector_evaluation(clean_sym, as_of_date=as_of_date)

        return tech_data, fund_data, news_data, own_data, sector_data

    def evaluate_stock(
        self,
        symbol: str,
        as_of_date: Optional[date] = None,
        config: Optional[CombinedScoringConfiguration] = None
    ) -> Dict[str, Any]:
        """Performs complete single-stock analysis and returns structured result."""
        clean_sym = symbol.strip().upper()
        target_date = as_of_date or date.today()
        cfg = config or self.get_or_create_default_config()

        stock_obj = self.db.query(Stock).filter(Stock.symbol == clean_sym).first()
        comp_name = stock_obj.company_name if stock_obj else clean_sym
        sec_name = stock_obj.sector.name if (stock_obj and stock_obj.sector) else "EQUITY"

        tech_data, fund_data, news_data, own_data, sector_data = self.extract_stock_module_data(clean_sym, target_date)

        confidence_eval = DataConfidenceService.evaluate_confidence(
            symbol=clean_sym,
            as_of_date=target_date,
            tech_data=tech_data,
            fund_data=fund_data,
            news_data=news_data,
            own_data=own_data,
            sector_available=self.sector_adapter.is_available()
        )

        risk_eval = IndependentRiskService.evaluate_risk(
            symbol=clean_sym,
            sector=sec_name,
            tech_data=tech_data,
            fund_data=fund_data,
            news_data=news_data,
            own_data=own_data,
            confidence_data=confidence_eval
        )

        scoring_eval = CombinedScoringService.compute_combined_evaluation(
            symbol=clean_sym,
            company_name=comp_name,
            sector=sec_name,
            config=cfg,
            tech_data=tech_data,
            fund_data=fund_data,
            news_data=news_data,
            own_data=own_data,
            sector_data=sector_data,
            risk_evaluation=risk_eval,
            confidence_evaluation=confidence_eval
        )

        explanation_eval = AIResearchExplanationService.generate_explanation(
            symbol=clean_sym,
            company_name=comp_name,
            sector=sec_name,
            classification=scoring_eval["classification"],
            combined_score=scoring_eval["combined_score"],
            risk_evaluation=risk_eval,
            confidence_evaluation=confidence_eval,
            scoring_evaluation=scoring_eval,
            tech_data=tech_data,
            fund_data=fund_data,
            news_data=news_data,
            own_data=own_data
        )

        return {
            "symbol": clean_sym,
            "company_name": comp_name,
            "sector": sec_name,
            "industry": stock_obj.industry if stock_obj else None,
            "analysis_date": date.today(),
            "as_of_date": target_date,
            "combined_score": scoring_eval["combined_score"],
            "classification": scoring_eval["classification"],
            "matrix_category": scoring_eval["matrix_category"],
            "is_eligible": scoring_eval["is_eligible"],
            "ineligibility_reason": scoring_eval["ineligibility_reason"],
            "technical_score": tech_data["technical_opportunity_score"] if tech_data else None,
            "fundamental_score": fund_data["fundamental_score"] if fund_data else None,
            "news_score": news_data["news_impact_score"] if news_data else None,
            "ownership_score": own_data["ownership_score"] if own_data else None,
            "sector_score": sector_data.get("sector_score"),
            "sector_status": sector_data.get("status", "NOT_AVAILABLE"),
            "active_weights": scoring_eval["active_weights"],
            "effective_weights": scoring_eval["effective_weights"],
            "missing_modules": scoring_eval["missing_modules"],
            "correlation_penalty": scoring_eval["correlation_penalty"],
            "correlation_notes": scoring_eval["correlation_notes"],
            "risk_score": risk_eval["risk_score"],
            "risk_category": risk_eval["risk_category"],
            "risk_breakdown": risk_eval["risk_breakdown"],
            "major_risk_factors": risk_eval["major_risk_factors"],
            "confidence_score": confidence_eval["confidence_score"],
            "confidence_category": confidence_eval["confidence_category"],
            "completeness_pct": confidence_eval["completeness_pct"],
            "freshness_days": confidence_eval["freshness_days"],
            "module_availability": confidence_eval["module_availability"],
            "missing_critical_fields": confidence_eval["missing_critical_fields"],
            "matched_categories": scoring_eval["matched_categories"],
            "positive_evidence": scoring_eval["positive_evidence"],
            "negative_evidence": scoring_eval["negative_evidence"],
            "key_catalysts": scoring_eval["key_catalysts"],
            "warning_signals": scoring_eval["warning_signals"],
            "ai_summary": explanation_eval["ai_summary"],
            "ai_strengths": explanation_eval["ai_strengths"],
            "ai_weaknesses": explanation_eval["ai_weaknesses"],
            "invalidation_conditions": explanation_eval["invalidation_conditions"],
            "evidence_hash": explanation_eval["evidence_hash"]
        }

    def run_combined_analysis(
        self,
        as_of_date: Optional[date] = None,
        strategy_type: str = "SWING"
    ) -> CombinedAnalysisRun:
        """Executes full universe batch analysis, stores historical run snapshot, and ranks candidates."""
        target_date = as_of_date or date.today()
        config = self.get_or_create_default_config()

        run_uuid = f"run_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}"
        run_record = CombinedAnalysisRun(
            run_uuid=run_uuid,
            run_date=target_date,
            started_at=datetime.now(timezone.utc),
            status="RUNNING",
            engine_version="1.0.0",
            config_version=config.version,
            parameters={"strategy_type": strategy_type, "as_of_date": target_date.isoformat()}
        )
        self.db.add(run_record)
        self.db.commit()
        self.db.refresh(run_record)

        try:
            stocks = self.db.query(Stock).filter(Stock.is_active == True).all()
            if not stocks:
                benchmark_symbols = ["RELIANCE", "TCS", "INFY", "HDFCBANK", "ICICIBANK", "LT", "ITC", "ONGC", "INDIGO", "ASIANPAINT", "TATASTEEL"]
                stocks = [Stock(symbol=sym, company_name=f"{sym} Corp", is_active=True) for sym in benchmark_symbols]

            results_to_save = []
            bullish_count = 0
            bearish_count = 0
            high_risk_count = 0
            insufficient_data_count = 0
            eligible_count = 0

            for stock in stocks:
                try:
                    eval_res = self.evaluate_stock(stock.symbol, as_of_date=target_date, config=config)
                    if eval_res["is_eligible"]:
                        eligible_count += 1
                        if eval_res["classification"] == "BULLISH":
                            bullish_count += 1
                        elif eval_res["classification"] == "BEARISH":
                            bearish_count += 1
                    else:
                        insufficient_data_count += 1

                    if eval_res["risk_score"] >= 65.0 or "HIGH_RISK_STOCKS" in eval_res["matched_categories"]:
                        high_risk_count += 1

                    result_obj = CombinedStockResult(
                        run_id=run_record.id,
                        symbol=eval_res["symbol"],
                        company_name=eval_res["company_name"],
                        sector=eval_res["sector"],
                        industry=eval_res["industry"],
                        analysis_date=eval_res["analysis_date"],
                        as_of_date=eval_res["as_of_date"],
                        combined_score=eval_res["combined_score"],
                        classification=eval_res["classification"],
                        matrix_category=eval_res["matrix_category"],
                        is_eligible=eval_res["is_eligible"],
                        ineligibility_reason=eval_res["ineligibility_reason"],
                        technical_score=eval_res["technical_score"],
                        fundamental_score=eval_res["fundamental_score"],
                        news_score=eval_res["news_score"],
                        ownership_score=eval_res["ownership_score"],
                        sector_score=eval_res["sector_score"],
                        sector_status=eval_res["sector_status"],
                        active_weights=eval_res["active_weights"],
                        effective_weights=eval_res["effective_weights"],
                        missing_modules=eval_res["missing_modules"],
                        correlation_penalty=eval_res["correlation_penalty"],
                        correlation_notes=eval_res["correlation_notes"],
                        risk_score=eval_res["risk_score"],
                        risk_category=eval_res["risk_category"],
                        risk_breakdown=eval_res["risk_breakdown"],
                        major_risk_factors=eval_res["major_risk_factors"],
                        confidence_score=eval_res["confidence_score"],
                        confidence_category=eval_res["confidence_category"],
                        completeness_pct=eval_res["completeness_pct"],
                        freshness_days=eval_res["freshness_days"],
                        module_availability=eval_res["module_availability"],
                        missing_critical_fields=eval_res["missing_critical_fields"],
                        matched_categories=eval_res["matched_categories"],
                        positive_evidence=eval_res["positive_evidence"],
                        negative_evidence=eval_res["negative_evidence"],
                        key_catalysts=eval_res["key_catalysts"],
                        warning_signals=eval_res["warning_signals"],
                        ai_summary=eval_res["ai_summary"],
                        ai_strengths=eval_res["ai_strengths"],
                        ai_weaknesses=eval_res["ai_weaknesses"],
                        invalidation_conditions=eval_res["invalidation_conditions"],
                        evidence_hash=eval_res["evidence_hash"]
                    )
                    results_to_save.append(result_obj)
                except Exception as e:
                    logger.error(f"Error evaluating stock {stock.symbol} in combined run: {e}", exc_info=True)
                    # One stock error must not terminate batch run
                    continue

            # Rank eligible opportunities by combined_score descending
            results_to_save.sort(
                key=lambda x: (x.combined_score is not None, float(x.combined_score or 0)),
                reverse=True
            )
            for rank, item in enumerate(results_to_save, start=1):
                if item.combined_score is not None:
                    item.opportunity_rank = rank

            self.db.add_all(results_to_save)

            run_record.completed_at = datetime.now(timezone.utc)
            run_record.status = "COMPLETED"
            run_record.total_stocks = len(results_to_save)
            run_record.eligible_stocks = eligible_count
            run_record.bullish_count = bullish_count
            run_record.bearish_count = bearish_count
            run_record.high_risk_count = high_risk_count
            run_record.insufficient_data_count = insufficient_data_count

            self.db.commit()
            self.db.refresh(run_record)
            logger.info(f"Combined analysis run {run_uuid} completed successfully: {eligible_count} eligible, {bullish_count} bullish.")
            return run_record

        except Exception as e:
            self.db.rollback()
            run_record.status = "FAILED"
            run_record.completed_at = datetime.now(timezone.utc)
            run_record.error_message = str(e)
            self.db.commit()
            logger.error(f"Combined analysis run {run_uuid} failed: {e}", exc_info=True)
            raise e

    def compare_stock_runs(
        self,
        symbol: str,
        current_run_id: Optional[int] = None,
        previous_run_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """Compares current research run vs previous research run for a specific stock."""
        clean_sym = symbol.strip().upper()

        if current_run_id:
            curr = self.db.query(CombinedStockResult).filter(
                CombinedStockResult.run_id == current_run_id,
                CombinedStockResult.symbol == clean_sym
            ).first()
        else:
            curr = self.db.query(CombinedStockResult).filter(
                CombinedStockResult.symbol == clean_sym
            ).order_by(desc(CombinedStockResult.id)).first()

        prev = None
        if curr:
            if previous_run_id:
                prev = self.db.query(CombinedStockResult).filter(
                    CombinedStockResult.run_id == previous_run_id,
                    CombinedStockResult.symbol == clean_sym
                ).first()
            else:
                prev = self.db.query(CombinedStockResult).filter(
                    CombinedStockResult.symbol == clean_sym,
                    CombinedStockResult.id < curr.id
                ).order_by(desc(CombinedStockResult.id)).first()

        score_diff = None
        risk_diff = None
        conf_diff = None
        class_changed = False

        if curr and prev:
            if curr.combined_score is not None and prev.combined_score is not None:
                score_diff = round(float(curr.combined_score) - float(prev.combined_score), 2)
            if curr.risk_score is not None and prev.risk_score is not None:
                risk_diff = round(float(curr.risk_score) - float(prev.risk_score), 2)
            if curr.confidence_score is not None and prev.confidence_score is not None:
                conf_diff = round(float(curr.confidence_score) - float(prev.confidence_score), 2)
            class_changed = curr.classification != prev.classification

        if not curr:
            change_summary = f"No historical analysis runs found for {clean_sym}."
        elif not prev:
            change_summary = f"Initial recorded analysis for {clean_sym}. Classification: {curr.classification} (Score: {curr.combined_score})."
        else:
            change_summary = (
                f"{clean_sym}: Score shifted by {score_diff:+.1f} pts ({prev.combined_score} -> {curr.combined_score}). "
                f"Classification: {prev.classification} -> {curr.classification}. "
                f"Risk score change: {risk_diff:+.1f} pts."
            )

        return {
            "symbol": clean_sym,
            "company_name": curr.company_name if curr else clean_sym,
            "current_run": curr,
            "previous_run": prev,
            "combined_score_diff": score_diff,
            "risk_score_diff": risk_diff,
            "confidence_score_diff": conf_diff,
            "classification_changed": class_changed,
            "previous_classification": prev.classification if prev else None,
            "current_classification": curr.classification if curr else None,
            "change_summary": change_summary
        }


# Type alias for cleaner unpacking
Tuple_Module_Data = tuple[
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Optional[Dict[str, Any]],
    Dict[str, Any]
]
