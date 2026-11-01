from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.ownership.models import ShareholdingPattern, DisclosedShareholder
from app.models.stock import Stock


class ForeignMoneyFlowService:
    @staticmethod
    def classify_foreign_flow(
        fii_change_pp: float,
        consecutive_quarters: int,
        latest_holding: float
    ) -> Tuple[str, str]:
        """
        Classifies foreign institutional money flow into standard categories:
        Returns (category, rationale).
        """
        if consecutive_quarters >= 2 and fii_change_pp >= 0.50:
            cat = "STRONG_FOREIGN_ACCUMULATION"
            rat = (
                f"Sustained institutional foreign entry. FII/FPI stake increased by {fii_change_pp:+.2f} pp "
                f"across {consecutive_quarters} consecutive quarters, reaching {latest_holding:.2f}%."
            )
        elif fii_change_pp > 0.15:
            cat = "FOREIGN_ACCUMULATION"
            rat = (
                f"Quarterly foreign accumulation detected. FII/FPI holding expanded by {fii_change_pp:+.2f} pp "
                f"to {latest_holding:.2f}%."
            )
        elif consecutive_quarters <= -2 and fii_change_pp <= -0.50:
            cat = "STRONG_FOREIGN_DISTRIBUTION"
            rat = (
                f"Consistent foreign institutional distribution. FII/FPI stake reduced by {fii_change_pp:+.2f} pp "
                f"over {abs(consecutive_quarters)} consecutive quarters to {latest_holding:.2f}%."
            )
        elif fii_change_pp < -0.15:
            cat = "FOREIGN_DISTRIBUTION"
            rat = (
                f"Quarterly foreign institutional selling. FII/FPI holding trimmed by {fii_change_pp:+.2f} pp "
                f"to {latest_holding:.2f}%."
            )
        else:
            cat = "FOREIGN_HOLDING_STABLE"
            rat = (
                f"Foreign institutional ownership remained largely unchanged at {latest_holding:.2f}% "
                f"({fii_change_pp:+.2f} pp QoQ change)."
            )

        return cat, rat

    @classmethod
    def get_foreign_money_flow_data(cls, db: Session) -> Dict[str, Any]:
        """
        Extracts:
        - Foreign Money Coming In (accumulating stocks)
        - Foreign Money Going Out (distributing stocks)
        - New Foreign Entries (newly disclosed foreign institutions >= 1%)
        - Foreign Exits
        """
        # Group by symbols and find latest 2 patterns
        all_patterns = db.query(ShareholdingPattern).order_by(
            ShareholdingPattern.symbol, ShareholdingPattern.filing_date.desc()
        ).all()

        by_symbol: Dict[str, List[ShareholdingPattern]] = {}
        for p in all_patterns:
            by_symbol.setdefault(p.symbol, []).append(p)

        coming_in = []
        going_out = []

        for sym, p_list in by_symbol.items():
            if len(p_list) < 2:
                continue
            latest = p_list[0]
            prev = p_list[1]

            diff_pp = round(float(latest.fii_holding) - float(prev.fii_holding), 2)
            consec = 1 if diff_pp > 0.05 else (-1 if diff_pp < -0.05 else 0)

            stock_obj = db.query(Stock).filter(Stock.symbol == sym).first()
            comp_name = stock_obj.company_name if stock_obj else sym
            sector_name = stock_obj.sector.name if stock_obj and stock_obj.sector else "General"

            # Check for newly disclosed foreign investors
            new_fii_holders = db.query(DisclosedShareholder).filter(
                DisclosedShareholder.symbol == sym,
                DisclosedShareholder.period == latest.period,
                DisclosedShareholder.category == "FII_FPI",
                DisclosedShareholder.entry_exit_status == "NEW_ENTRY"
            ).all()
            new_fii_names = [h.shareholder_name for h in new_fii_holders]

            item = {
                "symbol": sym,
                "company_name": comp_name,
                "sector": sector_name,
                "previous_fii_holding": float(prev.fii_holding),
                "latest_fii_holding": float(latest.fii_holding),
                "change_pp": diff_pp,
                "consecutive_quarters": consec,
                "reporting_period": latest.period,
                "new_foreign_investors": new_fii_names
            }

            if diff_pp > 0.15:
                coming_in.append(item)
            elif diff_pp < -0.15:
                going_out.append(item)

        # Sort by magnitude of change
        coming_in.sort(key=lambda x: x["change_pp"], reverse=True)
        going_out.sort(key=lambda x: x["change_pp"])

        # Fetch disclosed entries & exits
        new_entries = db.query(DisclosedShareholder).filter(
            DisclosedShareholder.category == "FII_FPI",
            DisclosedShareholder.entry_exit_status == "NEW_ENTRY"
        ).all()

        exits = db.query(DisclosedShareholder).filter(
            DisclosedShareholder.category == "FII_FPI",
            DisclosedShareholder.entry_exit_status == "EXIT"
        ).all()

        return {
            "foreign_money_in": coming_in,
            "foreign_money_out": going_out,
            "new_entries": new_entries,
            "exits": exits
        }

