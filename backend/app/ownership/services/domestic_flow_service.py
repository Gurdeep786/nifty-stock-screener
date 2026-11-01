from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.ownership.models import ShareholdingPattern, DisclosedShareholder
from app.models.stock import Stock


class DomesticMoneyFlowService:
    @staticmethod
    def classify_domestic_flow(
        dii_change_pp: float,
        consecutive_quarters: int,
        latest_holding: float
    ) -> Tuple[str, str]:
        """Classifies domestic institutional money flow (Mutual Funds + Insurance)."""
        if consecutive_quarters >= 2 and dii_change_pp >= 0.50:
            cat = "STRONG_DOMESTIC_ACCUMULATION"
            rat = (
                f"Sustained domestic institutional buying. DII stake rose {dii_change_pp:+.2f} pp "
                f"across {consecutive_quarters} consecutive quarters to {latest_holding:.2f}%."
            )
        elif dii_change_pp > 0.15:
            cat = "DOMESTIC_ACCUMULATION"
            rat = (
                f"Quarterly DII accumulation. Domestic institutional holding rose {dii_change_pp:+.2f} pp "
                f"to {latest_holding:.2f}%."
            )
        elif consecutive_quarters <= -2 and dii_change_pp <= -0.50:
            cat = "STRONG_DOMESTIC_DISTRIBUTION"
            rat = (
                f"Consistent DII selling pressure. DII stake reduced {dii_change_pp:+.2f} pp "
                f"over {abs(consecutive_quarters)} quarters to {latest_holding:.2f}%."
            )
        elif dii_change_pp < -0.15:
            cat = "DOMESTIC_DISTRIBUTION"
            rat = (
                f"Quarterly DII profit-taking / distribution. DII stake reduced {dii_change_pp:+.2f} pp "
                f"to {latest_holding:.2f}%."
            )
        else:
            cat = "DOMESTIC_HOLDING_STABLE"
            rat = (
                f"Domestic institutional ownership steady at {latest_holding:.2f}% "
                f"({dii_change_pp:+.2f} pp QoQ change)."
            )

        return cat, rat

    @classmethod
    def get_domestic_money_flow_data(cls, db: Session) -> Dict[str, Any]:
        all_patterns = db.query(ShareholdingPattern).order_by(
            ShareholdingPattern.symbol, ShareholdingPattern.filing_date.desc()
        ).all()

        by_symbol: Dict[str, List[ShareholdingPattern]] = {}
        for p in all_patterns:
            by_symbol.setdefault(p.symbol, []).append(p)

        accumulation = []
        distribution = []

        for sym, p_list in by_symbol.items():
            if len(p_list) < 2:
                continue
            latest = p_list[0]
            prev = p_list[1]

            diff_pp = round(float(latest.dii_holding) - float(prev.dii_holding), 2)

            stock_obj = db.query(Stock).filter(Stock.symbol == sym).first()
            comp_name = stock_obj.company_name if stock_obj else sym
            sector_name = stock_obj.sector.name if stock_obj and stock_obj.sector else "General"

            item = {
                "symbol": sym,
                "company_name": comp_name,
                "sector": sector_name,
                "previous_dii_holding": float(prev.dii_holding),
                "latest_dii_holding": float(latest.dii_holding),
                "change_pp": diff_pp,
                "mf_holding": float(latest.mutual_funds_holding),
                "insurance_holding": float(latest.insurance_holding),
                "reporting_period": latest.period
            }

            if diff_pp > 0.15:
                accumulation.append(item)
            elif diff_pp < -0.15:
                distribution.append(item)

        accumulation.sort(key=lambda x: x["change_pp"], reverse=True)
        distribution.sort(key=lambda x: x["change_pp"])

        top_mf_holders = db.query(DisclosedShareholder).filter(
            DisclosedShareholder.category.in_(["MUTUAL_FUND", "INSURANCE"])
        ).order_by(DisclosedShareholder.holding_percentage.desc()).limit(25).all()

        return {
            "domestic_accumulation": accumulation,
            "domestic_distribution": distribution,
            "top_mutual_fund_holdings": top_mf_holders
        }

