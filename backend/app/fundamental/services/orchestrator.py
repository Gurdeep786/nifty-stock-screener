from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import date, datetime, timezone
from app.fundamental.models import (
    FundamentalProfile, FinancialStatement, FundamentalMetrics, FundamentalScore, CombinedResearchResult
)
from app.fundamental.providers.yfinance_provider import YFinanceFundamentalProvider
from app.fundamental.services.financial_statement_service import FinancialStatementService
from app.fundamental.services.metrics_service import FundamentalMetricsService
from app.fundamental.services.health_and_redflags_service import FinancialHealthAndRedFlagsService
from app.fundamental.services.fundamental_scoring_service import FundamentalScoringService
from app.fundamental.services.combined_research_service import CombinedResearchService
from app.models.stock import Stock
from app.core.logging import logger


class FundamentalOrchestrator:
    """
    Coordinates data ingestion, ratio calculations, red flag detection,
    scoring, and technical screener integration across Indian equities.
    """

    def __init__(self, db: Session, provider=None):
        self.db = db
        self.provider = provider or YFinanceFundamentalProvider()
        self.statement_service = FinancialStatementService(db)
        self.metrics_service = FundamentalMetricsService(db)
        self.combined_service = CombinedResearchService(db)

    def analyze_stock(self, symbol: str) -> Optional[Dict[str, Any]]:
        clean_sym = symbol.strip().upper().split(".")[0]
        logger.info(f"Initiating fundamental analysis for {clean_sym}...")

        # 1. Company Profile
        prof_data = self.provider.get_company_profile(clean_sym)
        if not prof_data:
            logger.warning(f"Unable to retrieve company profile for {clean_sym}")
            # Check if existing profile in DB
            profile = self.db.query(FundamentalProfile).filter(FundamentalProfile.symbol == clean_sym).first()
            if not profile:
                return None
        else:
            profile = self.db.query(FundamentalProfile).filter(FundamentalProfile.symbol == clean_sym).first()
            if profile:
                profile.company_name = prof_data["company_name"]
                profile.sector = prof_data["sector"]
                profile.industry = prof_data["industry"]
                profile.market_cap_crore = prof_data["market_cap_crore"]
                profile.enterprise_value_crore = prof_data["enterprise_value_crore"]
                profile.current_price = prof_data["current_price"]
                profile.currency = prof_data["currency"]
                profile.website = prof_data["website"]
                profile.business_summary = prof_data["business_summary"]
                profile.employees = prof_data["employees"]
                profile.most_recent_quarter = prof_data["most_recent_quarter"]
                profile.updated_at = datetime.now(timezone.utc)
            else:
                profile = FundamentalProfile(
                    symbol=clean_sym,
                    company_name=prof_data["company_name"],
                    sector=prof_data["sector"],
                    industry=prof_data["industry"],
                    market_cap_crore=prof_data["market_cap_crore"],
                    enterprise_value_crore=prof_data["enterprise_value_crore"],
                    current_price=prof_data["current_price"],
                    currency=prof_data["currency"],
                    website=prof_data["website"],
                    business_summary=prof_data["business_summary"],
                    employees=prof_data["employees"],
                    most_recent_quarter=prof_data["most_recent_quarter"],
                    data_source=self.provider.provider_name,
                    updated_at=datetime.now(timezone.utc)
                )
                self.db.add(profile)
            self.db.commit()

        # 2. Ingest Financial Statements
        stmts_dict = self.provider.get_financial_statements(clean_sym)
        saved_stmts = self.statement_service.process_and_save_statements(clean_sym, stmts_dict)

        # 3. Market Valuation Multiples
        val_data = self.provider.get_valuation_and_market_data(clean_sym) or {}

        # 4. Compute Metrics across Statements
        # Query saved annual and quarterly statements
        annual_stmts = self.db.query(FinancialStatement).filter(
            FinancialStatement.symbol == clean_sym,
            FinancialStatement.period_type == "ANNUAL"
        ).order_by(FinancialStatement.statement_date.asc()).all()

        quarterly_stmts = self.db.query(FinancialStatement).filter(
            FinancialStatement.symbol == clean_sym,
            FinancialStatement.period_type == "QUARTERLY"
        ).order_by(FinancialStatement.statement_date.asc()).all()

        prior_m = None
        latest_annual_metrics = None

        # Group statements by period and compute metrics
        periods_set = sorted(list(set(s.period for s in annual_stmts + quarterly_stmts)))
        for p in periods_set:
            p_stmts = self.db.query(FinancialStatement).filter(
                FinancialStatement.symbol == clean_sym,
                FinancialStatement.period == p
            ).all()

            inc = next((s.raw_data for s in p_stmts if s.statement_type == "INCOME_STATEMENT"), {})
            bal = next((s.raw_data for s in p_stmts if s.statement_type == "BALANCE_SHEET"), {})
            cf = next((s.raw_data for s in p_stmts if s.statement_type == "CASH_FLOW"), {})
            stmt_date = p_stmts[0].statement_date if p_stmts else date.today()
            p_type = p_stmts[0].period_type if p_stmts else "ANNUAL"

            m = self.metrics_service.compute_metrics_for_period(
                symbol=clean_sym,
                period=p,
                statement_date=stmt_date,
                period_type=p_type,
                income_stmt=inc,
                balance_sheet=bal,
                cash_flow=cf,
                profile=profile,
                valuation_dict=val_data,
                prior_metrics=prior_m
            )

            # Upsert into DB
            existing_m = self.db.query(FundamentalMetrics).filter(
                FundamentalMetrics.symbol == clean_sym,
                FundamentalMetrics.period == p,
                FundamentalMetrics.period_type == p_type
            ).first()

            if existing_m:
                # Update attributes
                for col in m.__table__.columns.keys():
                    if col not in ["id", "symbol", "period"]:
                        setattr(existing_m, col, getattr(m, col))
                prior_m = existing_m
                if p_type == "ANNUAL":
                    latest_annual_metrics = existing_m
            else:
                self.db.add(m)
                prior_m = m
                if p_type == "ANNUAL":
                    latest_annual_metrics = m

        self.db.commit()

        # If no statements were returned, compute baseline metrics from valuation dict
        latest_metrics = self.db.query(FundamentalMetrics).filter(
            FundamentalMetrics.symbol == clean_sym
        ).order_by(desc(FundamentalMetrics.statement_date)).first()

        if not latest_metrics and val_data:
            latest_metrics = self.metrics_service.compute_metrics_for_period(
                symbol=clean_sym,
                period="TTM",
                statement_date=date.today(),
                period_type="ANNUAL",
                income_stmt={},
                balance_sheet={},
                cash_flow={},
                profile=profile,
                valuation_dict=val_data
            )
            self.db.add(latest_metrics)
            self.db.commit()

        if not latest_metrics:
            logger.warning(f"No fundamental metrics available for {clean_sym}")
            return None

        # 5. Red Flags Detection
        red_flags = FinancialHealthAndRedFlagsService.evaluate_red_flags(latest_metrics, profile=profile)

        # 6. Fundamental Scoring
        fund_score = FundamentalScoringService.evaluate_fundamental_score(latest_metrics, profile=profile)
        fund_score.red_flags = red_flags

        # Save FundamentalScore
        existing_s = self.db.query(FundamentalScore).filter(
            FundamentalScore.symbol == clean_sym,
            FundamentalScore.score_date == fund_score.score_date
        ).first()

        if existing_s:
            for col in fund_score.__table__.columns.keys():
                if col not in ["id", "symbol", "score_date"]:
                    setattr(existing_s, col, getattr(fund_score, col))
            saved_score = existing_s
        else:
            self.db.add(fund_score)
            saved_score = fund_score
        self.db.commit()

        # 7. Integrate with Technical Screener
        self.combined_service.compute_combined_for_stock(clean_sym, trading_date=date.today())

        return {
            "symbol": clean_sym,
            "profile": profile,
            "score": saved_score,
            "latest_metrics": latest_metrics,
            "red_flags": red_flags
        }

    def batch_analyze_universe(self, max_stocks: Optional[int] = None) -> Dict[str, Any]:
        """Runs fundamental analysis across active NIFTY 500 stocks."""
        stocks = self.db.query(Stock).filter(Stock.is_active == True).all()
        if max_stocks:
            stocks = stocks[:max_stocks]

        total = len(stocks)
        success = 0
        failed = 0
        incomplete = 0

        logger.info(f"Starting batch fundamental analysis for {total} stocks...")
        for s in stocks:
            try:
                res = self.analyze_stock(s.symbol)
                if res and res["score"].category != "INSUFFICIENT_DATA":
                    success += 1
                elif res and res["score"].category == "INSUFFICIENT_DATA":
                    incomplete += 1
                else:
                    failed += 1
            except Exception as e:
                logger.error(f"Failed fundamental analysis for {s.symbol}: {e}")
                failed += 1

        return {
            "total_scanned": total,
            "success_count": success,
            "incomplete_count": incomplete,
            "failed_count": failed,
            "status": "COMPLETED"
        }

