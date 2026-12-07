import os
import pickle
from typing import Dict, Any, List
import pandas as pd
import yfinance as yf
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.custom_scan import CustomScanRequest, CustomScanResponse
from app.services.custom_scan_service import CustomScanService, CACHE_FILE

router = APIRouter()


SCAN_PRESETS: List[Dict[str, Any]] = [
    {
        "id": "manas_primary",
        "author": "Manas Arora",
        "name": "Primary Volume Scan (90% Daily)",
        "description": "Price >= ₹30, Up >= 3% today, 30D Avg Vol >= 2L, Today Vol >= 3x Avg.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": 3.0,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": 3.0,
            "min_turnover_cr": None,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "manas_vcp",
        "author": "Manas Arora",
        "name": "4M Rally + VCP Tight Base",
        "description": "Up >= 30% in 4M, pullback <= 25%, rising 20 SMA, contracting VCP & tight bar <= 4%.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": None,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": None,
            "min_turnover_cr": None,
            "min_rally_4m_pct": 30.0,
            "max_pullback_pct": 25.0,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": True,
            "sma_20_rising": True,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": 1,
            "max_last_bar_range_pct": 4.0,
            "require_vcp_contraction": True,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "manas_1m_high",
        "author": "Manas Arora",
        "name": "1-Month High + Momentum",
        "description": "New 21-day closing high above rising 20 SMA with >= 1.5x volume & momentum.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": 1.0,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": 1.5,
            "min_turnover_cr": None,
            "min_perf_1m_pct": None,
            "min_perf_3m_pct": None,
            "min_rally_4m_pct": None,
            "max_pullback_pct": 15.0,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": True,
            "sma_20_rising": True,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": ["ONE_MONTH_HIGH", "STRONG_START"],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "manas_perf_3m",
        "author": "Manas Arora (Video 3)",
        "name": "3M Performance >= 30% + Vol",
        "description": "Price >= ₹30, Up >= 3%, 30D Avg Vol >= 2L, RVOL >= 3x, 3M Perf >= 30%.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": 3.0,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": 3.0,
            "min_turnover_cr": None,
            "min_perf_1m_pct": None,
            "min_perf_3m_pct": 30.0,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "manas_perf_1m",
        "author": "Manas Arora (Video 3)",
        "name": "1M Performance >= 10% (Early)",
        "description": "Price >= ₹30, Up >= 3%, 30D Avg Vol >= 2L, 1M Perf >= 10% for early turnarounds.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": 3.0,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": None,
            "min_turnover_cr": None,
            "min_perf_1m_pct": 10.0,
            "min_perf_3m_pct": None,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "manas_climax",
        "author": "Manas Arora",
        "name": "Climax Reversal (Mean Reversion)",
        "description": "4+ consecutive red bars stretched below 20 SMA for quick bounce setups.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": None,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": None,
            "min_turnover_cr": None,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": ["CLIMAX_REVERSAL"],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "himanshu_leaders",
        "author": "Himanshu Sharma (EP-74)",
        "name": "High RS Leaders (RS >= 80)",
        "description": "Price >= ₹10, 30D Turnover >= ₹7 Cr, above 21/50/200 EMA & RS Rank >= 80.",
        "params": {
            "universe_limit": 150,
            "min_price": 10,
            "max_price": None,
            "min_day_change_pct": None,
            "min_avg_vol_30d": None,
            "min_rvol_30d": None,
            "min_turnover_cr": 7.0,
            "min_rally_4m_pct": None,
            "max_pullback_pct": 25.0,
            "min_rs_score": 80.0,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": True,
            "above_50_ema": True,
            "above_200_ema": True,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "himanshu_entries",
        "author": "Himanshu Sharma (EP-74)",
        "name": "5 Entry Setups (Active Signals)",
        "description": "Above 200 EMA, >= ₹7 Cr turnover, RS >= 70 matching any of the 5 EP-74 entry patterns.",
        "params": {
            "universe_limit": 150,
            "min_price": 10,
            "max_price": None,
            "min_day_change_pct": None,
            "min_avg_vol_30d": None,
            "min_rvol_30d": None,
            "min_turnover_cr": 7.0,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": 70.0,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": True,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [
                "STANDARD_BREAKOUT",
                "PIVOT_BREAKOUT",
                "PULLBACK_EMA",
                "SHAKEOUT",
                "GAP_UP",
            ],
            "signal_mode": "ANY",
        },
    },
    {
        "id": "broad_liquid",
        "author": "All / Reset",
        "name": "All Liquid Stocks (No Filters)",
        "description": "Broad scan with Price >= ₹30 and 30D Avg Vol >= 2L ranked by RS & RVOL.",
        "params": {
            "universe_limit": 150,
            "min_price": 30,
            "max_price": None,
            "min_day_change_pct": None,
            "min_avg_vol_30d": 200000,
            "min_rvol_30d": None,
            "min_turnover_cr": None,
            "min_rally_4m_pct": None,
            "max_pullback_pct": None,
            "min_rs_score": None,
            "above_10_sma": False,
            "above_20_sma": False,
            "sma_20_rising": False,
            "above_21_ema": False,
            "above_50_ema": False,
            "above_200_ema": False,
            "min_purple_dots_4m": None,
            "max_last_bar_range_pct": None,
            "require_vcp_contraction": False,
            "entry_signals": [],
            "signal_mode": "ANY",
        },
    },
]


@router.get("/presets")
def get_scan_presets():
    """Return curated swing trading presets for Manas Arora & Himanshu Sharma (EP-74)."""
    return {"presets": SCAN_PRESETS}


@router.post("/run", response_model=CustomScanResponse)
def run_custom_scan(req: CustomScanRequest, db: Session = Depends(get_db)):
    """Run a custom multi-parameter scan over free NSE yfinance data."""
    service = CustomScanService(db)
    return service.run_custom_scan(req)


@router.get("/candles/{symbol}")
def get_quick_candles(
    symbol: str,
    days: int = Query(120, ge=30, le=250),
):
    """
    Return recent daily OHLCV + SMA(10, 20) + EMA(21, 50, 200) for Quick Chart inspection.
    Uses cached CustomScan yfinance frames first, then falls back cleanly to yfinance.
    """
    sym = symbol.strip().upper().replace(".NS", "")
    df = None

    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "rb") as f:
                payload = pickle.load(f)
            frames = payload.get("frames", {})
            if sym in frames:
                df = frames[sym].copy()
        except Exception:
            df = None

    if df is None or df.empty:
        try:
            raw = yf.download(
                f"{sym}.NS",
                period="1y",
                interval="1d",
                progress=False,
                auto_adjust=False,
            )
            if raw is not None and not raw.empty:
                if isinstance(raw.columns, pd.MultiIndex):
                    raw.columns = [c[0] for c in raw.columns]
                df = raw.dropna(subset=["Close"])[["Open", "High", "Low", "Close", "Volume"]].copy()
        except Exception:
            df = None

    if df is None or df.empty:
        raise HTTPException(status_code=404, detail=f"No free candle data available for {sym}")

    df = df.dropna(subset=["Close"]).sort_index()
    close = df["Close"].astype(float)
    df["sma10"] = close.rolling(10).mean()
    df["sma20"] = close.rolling(20).mean()
    df["ema21"] = close.ewm(span=21, adjust=False).mean()
    df["ema50"] = close.ewm(span=50, adjust=False).mean()
    df["ema200"] = close.ewm(span=200, adjust=False).mean()
    df["pct_chg"] = close.pct_change() * 100.0

    tail_df = df.tail(days)
    candles = []
    for idx, row in tail_df.iterrows():
        dt_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
        pct = 0.0 if pd.isna(row["pct_chg"]) else float(row["pct_chg"])
        vol = 0 if pd.isna(row["Volume"]) else int(row["Volume"])
        candles.append(
            {
                "date": dt_str,
                "open": round(float(row["Open"]), 2),
                "high": round(float(row["High"]), 2),
                "low": round(float(row["Low"]), 2),
                "close": round(float(row["Close"]), 2),
                "volume": vol,
                "day_change_pct": round(pct, 2),
                "purple_dot": bool(abs(pct) >= 5.0 and vol >= 500_000),
                "sma10": None if pd.isna(row["sma10"]) else round(float(row["sma10"]), 2),
                "sma20": None if pd.isna(row["sma20"]) else round(float(row["sma20"]), 2),
                "ema21": None if pd.isna(row["ema21"]) else round(float(row["ema21"]), 2),
                "ema50": None if pd.isna(row["ema50"]) else round(float(row["ema50"]), 2),
                "ema200": None if pd.isna(row["ema200"]) else round(float(row["ema200"]), 2),
            }
        )

    return {"symbol": sym, "count": len(candles), "candles": candles}

