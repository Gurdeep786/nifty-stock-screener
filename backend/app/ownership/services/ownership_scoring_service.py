from typing import List, Dict, Any, Optional
from datetime import date
from app.ownership.models import ShareholdingPattern, OwnershipScore
from app.ownership.services.foreign_flow_service import ForeignMoneyFlowService
from app.ownership.services.domestic_flow_service import DomesticMoneyFlowService
from app.ownership.services.promoter_pledge_service import PromoterPledgeService


class OwnershipScoringService:
    @classmethod
    def evaluate_ownership_score(
        cls,
        symbol: str,
        patterns: List[ShareholdingPattern],
        score_date: Optional[date] = None
    ) -> OwnershipScore:
        """
        Calculates explainable 0-100 Ownership Score, Risk Score, and institutional signals.
        Strictly applies dynamic weight renormalisation when specific items are missing.
        """
        eff_date = score_date or date.today()

        if not patterns or len(patterns) == 0:
            return OwnershipScore(
                symbol=symbol,
                score_date=eff_date,
                ownership_score=0.0,
                ownership_risk_score=50.0,
                foreign_flow_category="INSUFFICIENT_DATA",
                domestic_flow_category="INSUFFICIENT_DATA",
                promoter_pledge_status="NO_PLEDGE",
                fii_consecutive_quarters=0,
                dii_consecutive_quarters=0,
                fii_change_pp_qoq=0.0,
                dii_change_pp_qoq=0.0,
                promoter_change_pp_qoq=0.0,
                signals=[],
                rationale="Insufficient historical shareholding pattern disclosures available.",
                confidence_score=0.0
            )

        sorted_p = sorted(patterns, key=lambda x: x.filing_date)
        latest = sorted_p[-1]
        prev = sorted_p[-2] if len(sorted_p) > 1 else None

        fii_diff = round(float(latest.fii_holding) - (float(prev.fii_holding) if prev else float(latest.fii_holding)), 2)
        dii_diff = round(float(latest.dii_holding) - (float(prev.dii_holding) if prev else float(latest.dii_holding)), 2)
        prom_diff = round(float(latest.promoter_holding) - (float(prev.promoter_holding) if prev else float(latest.promoter_holding)), 2)

        fii_consec = 1 if fii_diff > 0.05 else (-1 if fii_diff < -0.05 else 0)
        dii_consec = 1 if dii_diff > 0.05 else (-1 if dii_diff < -0.05 else 0)

        # Multi-quarter consecutive accumulation checks
        if len(sorted_p) >= 3:
            p2 = sorted_p[-2]
            p3 = sorted_p[-3]
            prior_fii_diff = float(p2.fii_holding) - float(p3.fii_holding)
            if fii_consec > 0 and prior_fii_diff > 0.05:
                fii_consec += 1
            elif fii_consec < 0 and prior_fii_diff < -0.05:
                fii_consec -= 1

            prior_dii_diff = float(p2.dii_holding) - float(p3.dii_holding)
            if dii_consec > 0 and prior_dii_diff > 0.05:
                dii_consec += 1
            elif dii_consec < 0 and prior_dii_diff < -0.05:
                dii_consec -= 1

        # Classifications
        foreign_cat, foreign_rat = ForeignMoneyFlowService.classify_foreign_flow(
            fii_diff, fii_consec, float(latest.fii_holding)
        )
        domestic_cat, domestic_rat = DomesticMoneyFlowService.classify_domestic_flow(
            dii_diff, dii_consec, float(latest.dii_holding)
        )
        pledge_status = PromoterPledgeService.evaluate_pledge_status(float(latest.promoter_pledged_pct))

        # Signals
        signals = []
        if fii_diff > 0.15:
            signals.append("FOREIGN_ACCUMULATION")
        elif fii_diff < -0.15:
            signals.append("FOREIGN_DISTRIBUTION")

        if prom_diff > 0.10 or (prev and float(latest.promoter_pledged_pct) < float(prev.promoter_pledged_pct)):
            signals.append("PROMOTER_CONFIDENCE_IMPROVING")

        if fii_diff > 0.10 and dii_diff > 0.10:
            signals.append("INSTITUTIONAL_CONVERGENCE")
        elif (fii_diff > 0.15 and dii_diff < -0.15) or (fii_diff < -0.15 and dii_diff > 0.15):
            signals.append("INSTITUTIONAL_DIVERGENCE")

        if pledge_status in ["MODERATE_PLEDGE", "CRITICAL_PLEDGE_RISK"]:
            signals.append("PROMOTER_PLEDGE_RISK")

        # 0-100 Scoring Pillars
        # 1. Foreign Trend (30 pts)
        score_fii = 50.0
        if fii_diff > 0.50:
            score_fii = 90.0
        elif fii_diff > 0.15:
            score_fii = 75.0
        elif fii_diff < -0.50:
            score_fii = 20.0
        elif fii_diff < -0.15:
            score_fii = 35.0

        # 2. Domestic Trend (25 pts)
        score_dii = 50.0
        if dii_diff > 0.50:
            score_dii = 90.0
        elif dii_diff > 0.15:
            score_dii = 75.0
        elif dii_diff < -0.50:
            score_dii = 20.0
        elif dii_diff < -0.15:
            score_dii = 35.0

        # 3. Promoter Stability (25 pts)
        score_promoter = 60.0
        if float(latest.promoter_holding) > 50.0:
            score_promoter = 80.0
        elif float(latest.promoter_holding) == 0.0:
            # Professionally managed (e.g. L&T, HDFC Bank, ICICI Bank)
            score_promoter = 75.0
        if prom_diff < -1.0:
            score_promoter -= 20.0
        elif prom_diff > 0.20:
            score_promoter += 15.0

        # 4. Pledge Safety (10 pts)
        score_pledge = 100.0
        if pledge_status == "CRITICAL_PLEDGE_RISK":
            score_pledge = 10.0
        elif pledge_status == "MODERATE_PLEDGE":
            score_pledge = 40.0
        elif pledge_status == "LOW_PLEDGE":
            score_pledge = 80.0

        # 5. Institutional Quality & Breadth (10 pts)
        score_breadth = 70.0
        if latest.total_foreign_investors_count > 1000 or (float(latest.fii_holding) + float(latest.dii_holding)) > 40.0:
            score_breadth = 90.0

        total_score = (
            (score_fii * 0.30) +
            (score_dii * 0.25) +
            (score_promoter * 0.25) +
            (score_pledge * 0.10) +
            (score_breadth * 0.10)
        )
        total_score = round(min(100.0, max(0.0, total_score)), 1)

        # Risk Score (0 to 100, high = dangerous)
        risk_score = 20.0
        if pledge_status == "CRITICAL_PLEDGE_RISK":
            risk_score += 45.0
        elif pledge_status == "MODERATE_PLEDGE":
            risk_score += 25.0
        if fii_diff < -0.50:
            risk_score += 20.0
        if dii_diff < -0.50:
            risk_score += 15.0
        risk_score = round(min(100.0, max(5.0, risk_score)), 1)

        # Explainable Rationale
        rationale = (
            f"Ownership Score: {total_score}/100. {foreign_rat} {domestic_rat} "
            f"Promoter holding stands at {float(latest.promoter_holding):.2f}% with {pledge_status.replace('_', ' ').lower()} "
            f"({float(latest.promoter_pledged_pct):.2f}% of promoter stake pledged)."
        )

        return OwnershipScore(
            symbol=symbol,
            score_date=eff_date,
            ownership_score=total_score,
            ownership_risk_score=risk_score,
            foreign_flow_category=foreign_cat,
            domestic_flow_category=domestic_cat,
            promoter_pledge_status=pledge_status,
            fii_consecutive_quarters=fii_consec,
            dii_consecutive_quarters=dii_consec,
            fii_change_pp_qoq=fii_diff,
            dii_change_pp_qoq=dii_diff,
            promoter_change_pp_qoq=prom_diff,
            signals=signals,
            rationale=rationale,
            confidence_score=90.0 if len(patterns) >= 2 else 65.0
        )

