from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.ownership.models import ShareholdingPattern
from app.models.stock import Stock, Sector


class SectorOwnershipService:
    @classmethod
    def get_sector_ownership_flows(cls, db: Session) -> List[Dict[str, Any]]:
        """
        Aggregates quarterly institutional ownership changes by industry sector:
        - Average FII percentage point change
        - Average DII percentage point change
        - Number of accumulating vs distributing companies
        - Top foreign accumulated and distributed stock per sector
        """
        all_patterns = db.query(ShareholdingPattern).order_by(
            ShareholdingPattern.symbol, ShareholdingPattern.filing_date.desc()
        ).all()

        by_symbol: Dict[str, List[ShareholdingPattern]] = {}
        for p in all_patterns:
            by_symbol.setdefault(p.symbol, []).append(p)

        # Map stocks to sectors
        stocks = db.query(Stock).all()
        stock_to_sector = {}
        for s in stocks:
            sec_name = s.sector.name if s.sector else "General"
            stock_to_sector[s.symbol] = sec_name

        sector_data: Dict[str, Dict[str, Any]] = {}

        for sym, p_list in by_symbol.items():
            if len(p_list) < 2:
                continue
            latest = p_list[0]
            prev = p_list[1]

            sec = stock_to_sector.get(sym, "General")
            if sec not in sector_data:
                sector_data[sec] = {
                    "sector": sec,
                    "fii_changes": [],
                    "dii_changes": [],
                    "accumulating_count": 0,
                    "distributing_count": 0,
                    "stock_changes": []  # (symbol, fii_diff)
                }

            fii_diff = round(float(latest.fii_holding) - float(prev.fii_holding), 2)
            dii_diff = round(float(latest.dii_holding) - float(prev.dii_holding), 2)

            sector_data[sec]["fii_changes"].append(fii_diff)
            sector_data[sec]["dii_changes"].append(dii_diff)
            sector_data[sec]["stock_changes"].append((sym, fii_diff))

            if fii_diff > 0.10:
                sector_data[sec]["accumulating_count"] += 1
            elif fii_diff < -0.10:
                sector_data[sec]["distributing_count"] += 1

        summaries = []
        for sec, d in sector_data.items():
            f_list = d["fii_changes"]
            d_list = d["dii_changes"]
            total_co = len(f_list)

            avg_fii = round(sum(f_list) / total_co, 2) if total_co > 0 else 0.0
            avg_dii = round(sum(d_list) / total_co, 2) if total_co > 0 else 0.0

            sorted_stocks = sorted(d["stock_changes"], key=lambda x: x[1], reverse=True)
            top_acc = sorted_stocks[0][0] if sorted_stocks and sorted_stocks[0][1] > 0 else None
            top_dist = sorted_stocks[-1][0] if sorted_stocks and sorted_stocks[-1][1] < 0 else None

            summaries.append({
                "sector": sec,
                "avg_fii_change_pp": avg_fii,
                "avg_dii_change_pp": avg_dii,
                "accumulating_stocks_count": d["accumulating_count"],
                "distributing_stocks_count": d["distributing_count"],
                "total_companies": total_co,
                "top_foreign_accumulated_stock": top_acc,
                "top_foreign_distributed_stock": top_dist
            })

        summaries.sort(key=lambda x: x["avg_fii_change_pp"], reverse=True)
        return summaries

