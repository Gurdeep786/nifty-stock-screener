from fastapi import APIRouter
from app.api.v1.universe import router as universe_router
from app.api.v1.indicators import router as indicators_router
from app.api.v1.volume import router as volume_router
from app.api.v1.liquidity import router as liquidity_router
from app.api.v1.trend import router as trend_router
from app.api.v1.breakouts import router as breakouts_router
from app.api.v1.discovery import router as discovery_router
from app.api.v1.strategies import router as strategies_router
from app.api.v1.config import router as config_router
from app.api.v1.stock_detail import router as stock_detail_router
from app.api.v1.custom_scan import router as custom_scan_router

api_router = APIRouter()

api_router.include_router(universe_router, prefix="/universe", tags=["Universe"])
api_router.include_router(indicators_router, prefix="/indicators", tags=["Technical Indicators"])
api_router.include_router(volume_router, prefix="/volume", tags=["Adaptive Volume"])
api_router.include_router(liquidity_router, prefix="/liquidity", tags=["Liquidity Analysis"])
api_router.include_router(trend_router, prefix="/trend", tags=["Trend Classification"])
api_router.include_router(breakouts_router, prefix="/breakouts", tags=["Breakouts & Breakdowns"])
api_router.include_router(discovery_router, prefix="/discovery", tags=["Discovery Engine"])
api_router.include_router(strategies_router, prefix="/strategies", tags=["Strategies"])
api_router.include_router(config_router, prefix="/config", tags=["Configuration"])
api_router.include_router(stock_detail_router, prefix="/stock", tags=["Stock Details & Explanation"])
api_router.include_router(custom_scan_router, prefix="/scan", tags=["Custom Swing Scanner"])

