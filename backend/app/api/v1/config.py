from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.api.deps import get_db
from app.repositories.screening_repo import ScreeningRepository
from app.schemas.config import StrategyConfigSchema, StrategyConfigUpdateSchema

router = APIRouter()


@router.get("", response_model=StrategyConfigSchema)
def get_strategy_config(db: Session = Depends(get_db)):
    """Fetch active scoring weights, lookbacks, and screening thresholds."""
    repo = ScreeningRepository(db)
    cfg = repo.get_or_create_default_config()
    return StrategyConfigSchema(
        strategy_name=cfg.strategy_name,
        description=cfg.description,
        is_enabled=cfg.is_enabled,
        weights=cfg.weights,
        thresholds=cfg.thresholds
    )


@router.put("", response_model=StrategyConfigSchema)
def update_strategy_config(
    payload: StrategyConfigUpdateSchema = Body(...),
    db: Session = Depends(get_db)
):
    """
    Updates scoring weights, minimum turnover, and screening thresholds in PostgreSQL
    without modifying Python source code.
    """
    repo = ScreeningRepository(db)
    cfg = repo.get_or_create_default_config()

    if payload.weights is not None:
        # Normalize sum of weights to 1.0 if not already
        w = payload.weights.copy()
        total_w = sum(w.values())
        if total_w > 0:
            cfg.weights = {k: round(v / total_w, 4) for k, v in w.items()}
        else:
            cfg.weights = w

    if payload.thresholds is not None:
        updated_thresh = cfg.thresholds.copy()
        updated_thresh.update(payload.thresholds)
        cfg.thresholds = updated_thresh

    if payload.is_enabled is not None:
        cfg.is_enabled = payload.is_enabled

    cfg.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(cfg)

    return StrategyConfigSchema(
        strategy_name=cfg.strategy_name,
        description=cfg.description,
        is_enabled=cfg.is_enabled,
        weights=cfg.weights,
        thresholds=cfg.thresholds
    )

