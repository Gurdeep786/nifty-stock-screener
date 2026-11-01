from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.api.deps import get_db
from app.models.score import TechnicalStrategyConfig

router = APIRouter()


@router.get("")
def list_strategies(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    """List all available strategies with their description and configuration status."""
    configs = db.query(TechnicalStrategyConfig).all()
    if not configs:
        return [
            {
                "strategy_name": "SWING",
                "description": "Multi-day trend & momentum breakout strategy with adaptive volume",
                "is_enabled": True
            },
            {
                "strategy_name": "TREND_FOLLOWING",
                "description": "Systematic EMA alignment with ADX confirmation",
                "is_enabled": True
            },
            {
                "strategy_name": "MOMENTUM_BREAKOUT",
                "description": "20d/50d resistance breakout with RVOL surge",
                "is_enabled": True
            },
            {
                "strategy_name": "VOLUME_EXPANSION",
                "description": "Unusual relative volume expansion and accumulation clues",
                "is_enabled": True
            }
        ]

    return [{
        "strategy_name": c.strategy_name,
        "description": c.description,
        "is_enabled": c.is_enabled,
        "weights": c.weights,
        "thresholds": c.thresholds
    } for c in configs]

