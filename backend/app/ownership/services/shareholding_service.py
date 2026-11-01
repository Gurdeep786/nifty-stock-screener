from typing import List, Dict, Any, Optional, Tuple
from datetime import date, datetime, timezone
from sqlalchemy.orm import Session
from app.ownership.models import ShareholdingPattern, DisclosedShareholder
from app.ownership.providers.base import BaseOwnershipDataProvider


class ShareholdingService:
    def __init__(self, db: Session, provider: BaseOwnershipDataProvider):
        self.db = db
        self.provider = provider

    def sync_stock_shareholding(self, symbol: str) -> List[ShareholdingPattern]:
        """Ingests and upserts quarterly shareholding patterns for a stock."""
        clean_sym = symbol.strip().upper()
        raw_patterns = self.provider.get_shareholding_patterns(clean_sym)
        saved_patterns = []

        for p in raw_patterns:
            existing = self.db.query(ShareholdingPattern).filter(
                ShareholdingPattern.symbol == clean_sym,
                ShareholdingPattern.period == p["period"]
            ).first()

            if existing:
                for k, v in p.items():
                    setattr(existing, k, v)
                existing.retrieved_at = datetime.now(timezone.utc)
                saved_patterns.append(existing)
            else:
                new_p = ShareholdingPattern(
                    symbol=clean_sym,
                    **p
                )
                self.db.add(new_p)
                saved_patterns.append(new_p)

        self.db.commit()

        # Ingest disclosed shareholders
        for p in saved_patterns:
            holders = self.provider.get_disclosed_shareholders(clean_sym, p.period)
            for h in holders:
                existing_h = self.db.query(DisclosedShareholder).filter(
                    DisclosedShareholder.symbol == clean_sym,
                    DisclosedShareholder.period == p.period,
                    DisclosedShareholder.shareholder_name == h["shareholder_name"]
                ).first()
                if not existing_h:
                    new_h = DisclosedShareholder(
                        symbol=clean_sym,
                        period=p.period,
                        **h
                    )
                    self.db.add(new_h)
        self.db.commit()

        return saved_patterns

    @staticmethod
    def calculate_changes_pp(
        latest: ShareholdingPattern,
        previous: Optional[ShareholdingPattern]
    ) -> Dict[str, float]:
        """
        Calculates strict percentage-point changes (never percentage growth!):
        Delta_pp = Latest(%) - Previous(%)
        """
        if not previous:
            return {
                "fii_change_pp": 0.0,
                "dii_change_pp": 0.0,
                "promoter_change_pp": 0.0,
                "mf_change_pp": 0.0,
                "insurance_change_pp": 0.0,
                "public_change_pp": 0.0,
                "pledge_change_pp": 0.0
            }

        return {
            "fii_change_pp": round(float(latest.fii_holding) - float(previous.fii_holding), 2),
            "dii_change_pp": round(float(latest.dii_holding) - float(previous.dii_holding), 2),
            "promoter_change_pp": round(float(latest.promoter_holding) - float(previous.promoter_holding), 2),
            "mf_change_pp": round(float(latest.mutual_funds_holding) - float(previous.mutual_funds_holding), 2),
            "insurance_change_pp": round(float(latest.insurance_holding) - float(previous.insurance_holding), 2),
            "public_change_pp": round(float(latest.public_holding) - float(previous.public_holding), 2),
            "pledge_change_pp": round(float(latest.promoter_pledged_pct) - float(previous.promoter_pledged_pct), 2)
        }

    @staticmethod
    def calculate_consecutive_quarters(patterns: List[ShareholdingPattern]) -> Tuple[int, int]:
        """
        Calculates consecutive quarters of FII and DII accumulation/distribution.
        Returns (fii_consecutive, dii_consecutive).
        Positive integer = consecutive accumulation quarters.
        Negative integer = consecutive distribution quarters.
        """
        if len(patterns) < 2:
            return 0, 0

        # Patterns ordered oldest to newest
        sorted_p = sorted(patterns, key=lambda x: x.filing_date)

        fii_consecutive = 0
        dii_consecutive = 0

        # Check latest step
        last = sorted_p[-1]
        prev = sorted_p[-2]

        fii_diff = float(last.fii_holding) - float(prev.fii_holding)
        dii_diff = float(last.dii_holding) - float(prev.dii_holding)

        if fii_diff > 0.05:
            fii_consecutive = 1
        elif fii_diff < -0.05:
            fii_consecutive = -1

        if dii_diff > 0.05:
            dii_consecutive = 1
        elif dii_diff < -0.05:
            dii_consecutive = -1

        # Check further prior quarters if available
        if len(sorted_p) >= 3 and fii_consecutive != 0:
            p2 = sorted_p[-2]
            p3 = sorted_p[-3]
            prior_fii_diff = float(p2.fii_holding) - float(p3.fii_holding)
            if fii_consecutive > 0 and prior_fii_diff > 0.05:
                fii_consecutive += 1
            elif fii_consecutive < 0 and prior_fii_diff < -0.05:
                fii_consecutive -= 1

        if len(sorted_p) >= 3 and dii_consecutive != 0:
            p2 = sorted_p[-2]
            p3 = sorted_p[-3]
            prior_dii_diff = float(p2.dii_holding) - float(p3.dii_holding)
            if dii_consecutive > 0 and prior_dii_diff > 0.05:
                dii_consecutive += 1
            elif dii_consecutive < 0 and prior_dii_diff < -0.05:
                dii_consecutive -= 1

        return fii_consecutive, dii_consecutive

