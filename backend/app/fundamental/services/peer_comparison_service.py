import numpy as np
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc
from app.fundamental.models import FundamentalProfile, FundamentalMetrics, FundamentalScore
from app.fundamental.schemas import PeerMetricComparisonSchema, PeerComparisonResponse
from app.core.logging import logger


class PeerComparisonService:
    """
    Performs peer benchmarking across business similarity, industry, and sector groups.
    Computes relative valuation multiples and identifies sector leaders.
    """

    def __init__(self, db: Session):
        self.db = db

    def get_peers_for_stock(self, symbol: str, limit: int = 8) -> PeerComparisonResponse:
        target_profile = self.db.query(FundamentalProfile).filter(FundamentalProfile.symbol == symbol).first()
        if not target_profile or not target_profile.industry:
            return PeerComparisonResponse(
                target_symbol=symbol,
                sector=target_profile.sector if target_profile else None,
                industry=target_profile.industry if target_profile else None,
                peers_count=0,
                leader_symbol=None,
                valuation_verdict="UNAVAILABLE",
                peer_metrics=[]
            )

        # Query peers with same industry first, falling back to same sector
        peers = self.db.query(FundamentalProfile).filter(
            FundamentalProfile.industry == target_profile.industry,
            FundamentalProfile.symbol != symbol
        ).order_by(desc(FundamentalProfile.market_cap_crore)).limit(limit).all()

        if len(peers) < 2 and target_profile.sector:
            # Broaden to same sector
            peers = self.db.query(FundamentalProfile).filter(
                FundamentalProfile.sector == target_profile.sector,
                FundamentalProfile.symbol != symbol
            ).order_by(desc(FundamentalProfile.market_cap_crore)).limit(limit).all()

        all_profiles = [target_profile] + peers
        # Sort by market cap descending to find leader
        all_profiles.sort(key=lambda p: float(p.market_cap_crore or 0.0), reverse=True)
        leader_symbol = all_profiles[0].symbol if all_profiles else None

        peer_schemas: List[PeerMetricComparisonSchema] = []
        peer_pes: List[float] = []

        for p in all_profiles:
            # Latest metrics
            m = self.db.query(FundamentalMetrics).filter(
                FundamentalMetrics.symbol == p.symbol
            ).order_by(desc(FundamentalMetrics.statement_date)).first()

            # Latest score
            s = self.db.query(FundamentalScore).filter(
                FundamentalScore.symbol == p.symbol
            ).order_by(desc(FundamentalScore.score_date)).first()

            pe_val = float(m.pe_ratio) if (m and m.pe_ratio and m.pe_ratio > 0) else None
            if pe_val and p.symbol != symbol:
                peer_pes.append(pe_val)

            peer_schemas.append(PeerMetricComparisonSchema(
                symbol=p.symbol,
                company_name=p.company_name,
                market_cap_crore=float(p.market_cap_crore) if p.market_cap_crore else None,
                pe_ratio=pe_val,
                pb_ratio=float(m.pb_ratio) if (m and m.pb_ratio) else None,
                ev_to_ebitda=float(m.ev_to_ebitda) if (m and m.ev_to_ebitda) else None,
                roe=float(m.roe) if (m and m.roe) else None,
                roce=float(m.roce) if (m and m.roce) else None,
                net_profit_margin=float(m.net_profit_margin) if (m and m.net_profit_margin) else None,
                revenue_growth_yoy=float(m.revenue_growth_yoy) if (m and m.revenue_growth_yoy) else None,
                debt_to_equity=float(m.debt_to_equity) if (m and m.debt_to_equity) else None,
                dividend_yield=float(m.dividend_yield) if (m and m.dividend_yield) else None,
                fundamental_score=float(s.fundamental_score) if s else None,
                is_target_stock=(p.symbol == symbol),
                is_sector_leader=(p.symbol == leader_symbol)
            ))

        # Valuation verdict based on peer median P/E
        target_m = self.db.query(FundamentalMetrics).filter(
            FundamentalMetrics.symbol == symbol
        ).order_by(desc(FundamentalMetrics.statement_date)).first()
        target_pe = float(target_m.pe_ratio) if (target_m and target_m.pe_ratio and target_m.pe_ratio > 0) else None

        verdict = "UNAVAILABLE"
        if target_pe and len(peer_pes) >= 2:
            median_pe = float(np.median(peer_pes))
            if target_pe < (0.80 * median_pe):
                verdict = "UNDERVALUED_RELATIVE_TO_PEERS"
            elif target_pe > (1.25 * median_pe):
                verdict = "PREMIUM_VALUATION"
            else:
                verdict = "IN_LINE_WITH_PEERS"

        return PeerComparisonResponse(
            target_symbol=symbol,
            sector=target_profile.sector,
            industry=target_profile.industry,
            peers_count=len(peers),
            leader_symbol=leader_symbol,
            valuation_verdict=verdict,
            peer_metrics=peer_schemas
        )

