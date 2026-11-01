from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.ownership.models import ShareholdingPattern
from app.models.stock import Stock


class PromoterPledgeService:
    @staticmethod
    def evaluate_pledge_status(pledged_pct_of_promoter: float) -> str:
        """Classifies promoter pledge exposure."""
        if pledged_pct_of_promoter <= 0.01:
            return "NO_PLEDGE"
        elif pledged_pct_of_promoter < 5.0:
            return "LOW_PLEDGE"
        elif pledged_pct_of_promoter < 20.0:
            return "MODERATE_PLEDGE"
        else:
            return "CRITICAL_PLEDGE_RISK"

    @classmethod
    def get_promoter_and_pledge_data(cls, db: Session) -> Dict[str, Any]:
        """
        Extracts promoter changes and pledge monitoring across active stocks:
        - Critical pledge risk stocks
        - Increasing pledge stocks
        - Promoter buying stocks
        - Promoter selling stocks
        """
        all_patterns = db.query(ShareholdingPattern).order_by(
            ShareholdingPattern.symbol, ShareholdingPattern.filing_date.desc()
        ).all()

        by_symbol: Dict[str, List[ShareholdingPattern]] = {}
        for p in all_patterns:
            by_symbol.setdefault(p.symbol, []).append(p)

        critical_pledge = []
        increasing_pledge = []
        promoter_buying = []
        promoter_selling = []

        for sym, p_list in by_symbol.items():
            if len(p_list) == 0:
                continue
            latest = p_list[0]
            prev = p_list[1] if len(p_list) > 1 else None

            prom_change = round(float(latest.promoter_holding) - (float(prev.promoter_holding) if prev else float(latest.promoter_holding)), 2)
            pledge_change = round(float(latest.promoter_pledged_pct) - (float(prev.promoter_pledged_pct) if prev else float(latest.promoter_pledged_pct)), 2)

            pledge_status = cls.evaluate_pledge_status(float(latest.promoter_pledged_pct))

            stock_obj = db.query(Stock).filter(Stock.symbol == sym).first()
            comp_name = stock_obj.company_name if stock_obj else sym
            sector_name = stock_obj.sector.name if stock_obj and stock_obj.sector else "General"

            item = {
                "symbol": sym,
                "company_name": comp_name,
                "sector": sector_name,
                "promoter_holding": float(latest.promoter_holding),
                "promoter_change_pp": prom_change,
                "pledged_pct_of_promoter": float(latest.promoter_pledged_pct),
                "pledged_pct_of_total": float(latest.promoter_pledged_total_pct),
                "pledge_change_pp": pledge_change,
                "pledge_risk_category": pledge_status
            }

            if pledge_status in ["MODERATE_PLEDGE", "CRITICAL_PLEDGE_RISK"]:
                critical_pledge.append(item)

            if pledge_change > 0.10:
                increasing_pledge.append(item)

            if prom_change > 0.15:
                promoter_buying.append(item)
            elif prom_change < -0.15:
                promoter_selling.append(item)

        critical_pledge.sort(key=lambda x: x["pledged_pct_of_promoter"], reverse=True)
        promoter_buying.sort(key=lambda x: x["promoter_change_pp"], reverse=True)
        promoter_selling.sort(key=lambda x: x["promoter_change_pp"])

        return {
            "critical_pledge_stocks": critical_pledge,
            "increasing_pledge_stocks": increasing_pledge,
            "promoter_buying_stocks": promoter_buying,
            "promoter_selling_stocks": promoter_selling
        }

