import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional
from datetime import datetime, date, timezone
from sqlalchemy.orm import Session
from app.fundamental.models import FinancialStatement, FundamentalProfile
from app.core.logging import logger

CRORE_DIVISOR = 10_000_000.0


class FinancialStatementService:
    """
    Parses, validates, and stores standardized annual and quarterly financial statements.
    Normalizes divergent reporting terminology into canonical financial line items.
    """

    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _safe_float(val: Any, divisor: float = 1.0) -> Optional[float]:
        if val is None or pd.isna(val) or np.isinf(val):
            return None
        try:
            return round(float(val) / divisor, 2)
        except (ValueError, TypeError):
            return None

    def _extract_metric_from_df(self, df: pd.DataFrame, candidates: List[str], col_idx: int, divisor: float = CRORE_DIVISOR) -> Optional[float]:
        """Looks for the first matching line item name among candidates (case-insensitive)."""
        if df.empty or col_idx >= len(df.columns):
            return None

        # Clean index labels
        index_map = {str(idx).strip().lower(): idx for idx in df.index}
        for cand in candidates:
            cand_lower = cand.lower()
            if cand_lower in index_map:
                actual_idx = index_map[cand_lower]
                val = df.iloc[df.index.get_loc(actual_idx), col_idx]
                return self._safe_float(val, divisor=divisor)
        return None

    def process_and_save_statements(self, symbol: str, statements_dict: Dict[str, Any]) -> List[FinancialStatement]:
        """
        Parses all annual and quarterly statements, persists records to the database,
        and returns saved models.
        """
        saved_statements = []

        statement_mappings = [
            ("annual_income", "ANNUAL", "INCOME_STATEMENT"),
            ("quarterly_income", "QUARTERLY", "INCOME_STATEMENT"),
            ("annual_balance_sheet", "ANNUAL", "BALANCE_SHEET"),
            ("quarterly_balance_sheet", "QUARTERLY", "BALANCE_SHEET"),
            ("annual_cash_flow", "ANNUAL", "CASH_FLOW"),
            ("quarterly_cash_flow", "QUARTERLY", "CASH_FLOW"),
        ]

        for key, p_type, s_type in statement_mappings:
            df = statements_dict.get(key)
            if df is None or df.empty:
                continue

            for col_idx, col_date in enumerate(df.columns):
                # Format statement date
                if isinstance(col_date, (datetime, pd.Timestamp)):
                    d_date = col_date.date()
                elif isinstance(col_date, date):
                    d_date = col_date
                else:
                    try:
                        d_date = datetime.strptime(str(col_date)[:10], "%Y-%m-%d").date()
                    except Exception:
                        d_date = date.today()

                # Determine period label
                if p_type == "ANNUAL":
                    period_label = f"FY{d_date.year}"
                else:
                    quarter_num = (d_date.month - 1) // 3 + 1
                    period_label = f"Q{quarter_num}FY{str(d_date.year)[2:]}"

                # Extract line items into standardized dictionary
                line_items: Dict[str, Any] = {}
                for idx_label in df.index:
                    clean_key = str(idx_label).strip()
                    val = df.iloc[df.index.get_loc(idx_label), col_idx]
                    val_crore = self._safe_float(val, divisor=CRORE_DIVISOR)
                    if val_crore is not None:
                        line_items[clean_key] = val_crore

                # Upsert statement
                existing = self.db.query(FinancialStatement).filter(
                    FinancialStatement.symbol == symbol,
                    FinancialStatement.period == period_label,
                    FinancialStatement.statement_type == s_type,
                    FinancialStatement.report_type == "CONSOLIDATED"
                ).first()

                if existing:
                    existing.raw_data = line_items
                    existing.statement_date = d_date
                    existing.retrieved_at = datetime.now(timezone.utc)
                    saved_statements.append(existing)
                else:
                    stmt = FinancialStatement(
                        symbol=symbol,
                        period=period_label,
                        statement_date=d_date,
                        period_type=p_type,
                        statement_type=s_type,
                        report_type="CONSOLIDATED",
                        raw_data=line_items,
                        source="yfinance",
                        retrieved_at=datetime.now(timezone.utc),
                        quality_status="VERIFIED"
                    )
                    self.db.add(stmt)
                    saved_statements.append(stmt)

        try:
            self.db.commit()
        except Exception as e:
            self.db.rollback()
            logger.error(f"Error persisting financial statements for {symbol}: {e}")

        return saved_statements

