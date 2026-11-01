from typing import List, Optional, Dict, Any
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.models.screening import ScreeningRun, ScreeningResult
from app.models.score import TechnicalStrategyConfig, TechnicalScore
from app.engine.scoring import DEFAULT_SWING_WEIGHTS


class ScreeningRepository:
    """Repository handling persistence and queries for screening runs, candidates, and strategy configurations."""

    def __init__(self, db: Session):
        self.db = db

    def get_or_create_default_config(self) -> TechnicalStrategyConfig:
        cfg = self.db.query(TechnicalStrategyConfig).filter(
            TechnicalStrategyConfig.strategy_name == "SWING"
        ).first()

        if not cfg:
            cfg = TechnicalStrategyConfig(
                strategy_name="SWING",
                description="Default adaptive swing technical discovery strategy",
                is_enabled=True,
                weights=DEFAULT_SWING_WEIGHTS,
                thresholds={
                    "min_turnover_cr": 1.0,
                    "min_opportunity_score": 60.0,
                    "max_risk_score": 75.0,
                    "min_history_sessions": 30
                }
            )
            try:
                self.db.add(cfg)
                self.db.commit()
                self.db.refresh(cfg)
            except Exception:
                self.db.rollback()
                raise

        return cfg

    def create_screening_run(self, run_date: date, parameters: Optional[Dict[str, Any]] = None) -> ScreeningRun:
        run = ScreeningRun(
            run_date=run_date,
            started_at=datetime.now(timezone.utc),
            status="RUNNING",
            parameters=parameters or {}
        )
        try:
            self.db.add(run)
            self.db.commit()
            self.db.refresh(run)
        except Exception:
            self.db.rollback()
            raise
        return run

    def complete_screening_run(
        self,
        run_id: int,
        total_scanned: int,
        total_selected: int,
        total_rejected: int
    ) -> ScreeningRun:
        run = self.db.query(ScreeningRun).filter(ScreeningRun.id == run_id).first()
        if run:
            try:
                run.status = "COMPLETED"
                run.total_scanned = total_scanned
                run.total_selected = total_selected
                run.total_rejected = total_rejected
                run.completed_at = datetime.now(timezone.utc)
                self.db.commit()
                self.db.refresh(run)
            except Exception:
                self.db.rollback()
                raise
        return run

    def save_screening_results(self, results: List[ScreeningResult]) -> None:
        if results:
            try:
                self.db.add_all(results)
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise

    def get_latest_results(
        self,
        strategy_type: Optional[str] = None,
        rank_category: Optional[str] = None,
        categories: Optional[List[str]] = None,
        min_score: Optional[float] = None,
        is_selected_only: Optional[bool] = None,
        limit: int = 50,
        offset: int = 0
    ) -> List[ScreeningResult]:
        run_query = self.db.query(ScreeningRun).filter(ScreeningRun.status == "COMPLETED")
        if strategy_type:
            # Query the latest completed run that contains results for the requested strategy
            run_query = run_query.filter(
                ScreeningRun.id.in_(
                    self.db.query(ScreeningResult.run_id).filter(ScreeningResult.strategy_type == strategy_type)
                )
            )
        elif categories:
            run_query = run_query.filter(
                ScreeningRun.id.in_(
                    self.db.query(ScreeningResult.run_id).filter(ScreeningResult.rank_category.in_(categories))
                )
            )
        elif rank_category:
            run_query = run_query.filter(
                ScreeningRun.id.in_(
                    self.db.query(ScreeningResult.run_id).filter(ScreeningResult.rank_category == rank_category)
                )
            )
        latest_run = run_query.order_by(desc(ScreeningRun.id)).first()

        if not latest_run:
            return []

        query = self.db.query(ScreeningResult).filter(ScreeningResult.run_id == latest_run.id)

        if strategy_type:
            query = query.filter(ScreeningResult.strategy_type == strategy_type)
        if rank_category:
            query = query.filter(ScreeningResult.rank_category == rank_category)
        if categories:
            query = query.filter(ScreeningResult.rank_category.in_(categories))
        if is_selected_only is not None:
            query = query.filter(ScreeningResult.is_selected == is_selected_only)
        if min_score is not None:
            query = query.filter(ScreeningResult.final_score >= min_score)

        return query.order_by(ScreeningResult.final_score.desc()).offset(offset).limit(limit).all()

    def get_stock_result(self, symbol: str) -> Optional[ScreeningResult]:
        return self.db.query(ScreeningResult).filter(
            ScreeningResult.symbol == symbol
        ).order_by(desc(ScreeningResult.id)).first()

