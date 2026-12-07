import os
import time
import pickle
from datetime import datetime
from typing import Dict, List, Any, Optional, Tuple
import numpy as np
import pandas as pd
import yfinance as yf
from sqlalchemy.orm import Session

from app.models.stock import Stock, Sector
from app.schemas.custom_scan import (
    CustomScanRequest,
    CustomScanStockResult,
    CustomScanResponse,
    MarketEnvironmentSummary,
)
from app.core.logging import logger

CACHE_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    ".custom_scan_cache.pkl",
)
CACHE_TTL_SECONDS = 4 * 3600  # 4 hours free cache


class CustomScanService:
    """
    Free, fast multi-parameter scanner supporting Manas Arora & Himanshu Sharma (EP-74)
    swing trading criteria across NSE stocks using cached yfinance OHLCV data.
    """

    def __init__(self, db: Session):
        self.db = db

    def _get_universe_stocks(self, limit: int) -> List[Tuple[str, str, Optional[str]]]:
        rows = (
            self.db.query(Stock.symbol, Stock.company_name, Sector.name)
            .outerjoin(Sector, Stock.sector_id == Sector.id)
            .filter(Stock.is_active == True)
            .order_by(Stock.symbol.asc())
            .all()
        )
        # Prioritize liquid bellwethers first when scanning subsets (50 / 150)
        priority = [
            "RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY", "SBIN", "BHARTIARTL",
            "LT", "AXISBANK", "KOTAKBANK", "BAJFINANCE", "TITAN", "SUNPHARMA",
            "TRENT", "BEL", "HAL", "MAZDOCK", "COCHINSHIP", "GRSE", "PARAS",
            "MCX", "BSE", "IREDA", "NATIONALUM", "ZENTEC", "KAYNES", "PAYTM",
            "AEGISLOG", "EXICOM", "NETWEB", "MTARTECH", "STLTECH", "LAURUSLABS",
            "SHILPAMED", "E2E", "AEROFLEX", "SBCL", "TBZ", "RRKABEL", "PCJEWELLER",
            "TATAMOTORS", "TATASTEEL", "TATACHEM", "INDIGOPNTS", "CARRARO",
            "EPACK", "DIXON", "POLYCAB", "KEI", "PERSISTENT", "COFORGE", "KPITTECH",
            "TATAELXSI", "ASTRAL", "DEEPAKNTR", "NAVINFLUOR", "SOLARINDS", "BDL",
            "BHEL", "PFC", "RECLTD", "NHPC", "SJVN", "IRFC", "RVNL", "TITAGARH",
            "SUZLON", "INOXWIND", "ADANIPOWER", "ADANIENT", "JSWSTEEL", "HINDALCO",
            "VEDL", "NMDC", "COALINDIA", "ONGC", "NTPC", "POWERGRID", "DLF",
            "LODHA", "PRESTIGE", "OBEROIRLTY", "GODREJPROP", "ZOMATO", "ETERNAL",
            "POLICYBZR", "NYKAA", "ANGELONE", "CDSL", "CAMS", "KFINTECH",
            "ABCAPITAL", "CHOLAFIN", "SHRIRAMFIN", "MUTHOOTFIN", "MANAPPURAM",
            "CUMMINSIND", "THERMAX", "CGPOWER", "SIEMENS", "ABB", "BHARATFORG",
            "SONACOMS", "MOTHERSON", "TVSMOTOR", "BAJAJ-AUTO", "EICHERMOT", "M&M",
            "MARUTI", "HEROMOTOCO", "APOLLOHOSP", "MAXHEALTH", "FORTIS", "LUPIN",
            "AUROPHARMA", "DRREDDY", "CIPLA", "DIVISLAB", "GLENMARK", "GRANULES",
            "INDHOTEL", "EIHOTEL", "CHALET", "LEMONTREE", "INDIGO", "GMRINFRA",
            "KALYANKJIL", "SENCO", "TITAN", "DMART", "VBL", "GODREJCP", "DABUR",
            "MARICO", "ITC", "HINDUNILVR", "NESTLEIND", "COLPAL", "BRITANNIA",
        ]
        by_sym = {r[0]: r for r in rows}
        ordered: List[Tuple[str, str, Optional[str]]] = []
        seen = set()
        for p in priority:
            if p in by_sym and p not in seen:
                ordered.append(by_sym[p])
                seen.add(p)
            elif p not in seen:
                # Allow iconic swing leaders even if not in NIFTY 500 table
                ordered.append((p, p, None))
                seen.add(p)
        for r in rows:
            if r[0] not in seen:
                ordered.append(r)
                seen.add(r[0])
        return ordered[:limit]

    def _load_or_fetch_market_data(
        self, symbols: List[str], force_refresh: bool
    ) -> Tuple[Dict[str, pd.DataFrame], Optional[pd.DataFrame], bool, float]:
        now = time.time()
        cached_frames: Dict[str, pd.DataFrame] = {}
        cached_idx: Optional[pd.DataFrame] = None
        cache_ts = 0.0

        if not force_refresh and os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, "rb") as f:
                    payload = pickle.load(f)
                cached_frames = payload.get("frames", {})
                cached_idx = payload.get("index_df")
                cache_ts = float(payload.get("ts", 0.0))
            except Exception as e:
                logger.warning(f"Cache read ignored: {e}")

        age_sec = now - cache_ts
        missing = [s for s in symbols if s not in cached_frames]

        if not force_refresh and cache_ts > 0 and age_sec < CACHE_TTL_SECONDS and not missing and cached_idx is not None:
            return cached_frames, cached_idx, True, round(age_sec / 60.0, 1)

        to_fetch = symbols if (force_refresh or age_sec >= CACHE_TTL_SECONDS) else missing
        logger.info(f"Fetching free OHLCV via yfinance for {len(to_fetch)} symbols (batch)...")

        if to_fetch:
            # Download in chunks of 100 to keep yfinance fast & reliable
            for i in range(0, len(to_fetch), 100):
                chunk = to_fetch[i : i + 100]
                yf_tickers = [f"{s}.NS" for s in chunk]
                try:
                    raw = yf.download(
                        tickers=" ".join(yf_tickers),
                        period="1y",
                        interval="1d",
                        group_by="ticker",
                        threads=True,
                        progress=False,
                        auto_adjust=False,
                    )
                    if raw is None or raw.empty:
                        continue
                    if isinstance(raw.columns, pd.MultiIndex):
                        lvl0 = set(raw.columns.get_level_values(0))
                        for sym, yt in zip(chunk, yf_tickers):
                            if yt in lvl0:
                                sub = raw[yt].dropna(subset=["Close"])
                                if len(sub) >= 25:
                                    cached_frames[sym] = sub[["Open", "High", "Low", "Close", "Volume"]].copy()
                    else:
                        # Single ticker fallback
                        sub = raw.dropna(subset=["Close"])
                        if len(sub) >= 25:
                            cached_frames[chunk[0]] = sub[["Open", "High", "Low", "Close", "Volume"]].copy()
                except Exception as e:
                    logger.warning(f"Chunk yfinance download warning: {e}")

        if force_refresh or cached_idx is None or age_sec >= CACHE_TTL_SECONDS:
            try:
                idx_raw = yf.download("^NSEMDCP50", period="6mo", interval="1d", progress=False, auto_adjust=False)
                if idx_raw is not None and not idx_raw.empty:
                    if isinstance(idx_raw.columns, pd.MultiIndex):
                        idx_raw.columns = [c[0] for c in idx_raw.columns]
                    cached_idx = idx_raw.dropna(subset=["Close"])[["Open", "High", "Low", "Close"]].copy()
            except Exception as e:
                logger.warning(f"Index download warning: {e}")

        try:
            with open(CACHE_FILE, "wb") as f:
                pickle.dump({"ts": now, "frames": cached_frames, "index_df": cached_idx}, f)
        except Exception as e:
            logger.warning(f"Cache save warning: {e}")

        return cached_frames, cached_idx, False, 0.0

    def _compute_metrics(
        self, sym: str, name: str, sector: Optional[str], df: pd.DataFrame
    ) -> Optional[Dict[str, Any]]:
        if df is None or len(df) < 35:
            return None

        d = df.copy()
        close = d["Close"].astype(float)
        open_p = d["Open"].astype(float)
        high = d["High"].astype(float)
        low = d["Low"].astype(float)
        vol = d["Volume"].astype(float)

        d["SMA10"] = close.rolling(10).mean()
        d["SMA20"] = close.rolling(20).mean()
        d["EMA21"] = close.ewm(span=21, adjust=False).mean()
        d["EMA50"] = close.ewm(span=50, adjust=False).mean()
        d["EMA200"] = close.ewm(span=200, adjust=False).mean()
        d["VolSMA30"] = vol.rolling(30).mean()
        d["Pct"] = close.pct_change() * 100.0
        d["RangePct"] = ((high - low) / low.replace(0, np.nan)) * 100.0
        d["GapPct"] = ((open_p - close.shift(1)) / close.shift(1).replace(0, np.nan)) * 100.0

        last = d.iloc[-1]
        prev = d.iloc[-2]
        c_val = float(last["Close"])
        if not np.isfinite(c_val) or c_val <= 0:
            return None

        avg_vol_30 = float(last["VolSMA30"]) if np.isfinite(last["VolSMA30"]) else float(vol.tail(30).mean())
        last_vol = int(last["Volume"]) if np.isfinite(last["Volume"]) else 0
        rvol_30 = round(last_vol / avg_vol_30, 2) if avg_vol_30 > 0 else 0.0

        # 30-day average daily turnover in Crores (1 Cr = 1e7)
        avg_turnover_cr = round(float((close * vol).tail(30).mean()) / 1e7, 2)
        day_chg = round(float(last["Pct"]) if np.isfinite(last["Pct"]) else 0.0, 2)

        # 4-Month (approx 85 trading days) Rally & Pullback
        w4 = d.tail(85)
        low_4m = float(w4["Low"].min())
        low_4m_idx = w4["Low"].idxmin()
        after_low = w4.loc[low_4m_idx:]
        peak_after_low = float(after_low["High"].max()) if len(after_low) else c_val
        high_4m = float(w4["High"].max())

        rally_4m_pct = round(((peak_after_low - low_4m) / low_4m) * 100.0, 1) if low_4m > 0 else 0.0
        pullback_pct = round(((high_4m - c_val) / high_4m) * 100.0, 1) if high_4m > 0 else 0.0

        # 3M & 1M return for Relative Strength ranking
        ret_3m = ((c_val - float(d["Close"].iloc[-min(63, len(d))])) / float(d["Close"].iloc[-min(63, len(d))])) * 100.0
        ret_1m = ((c_val - float(d["Close"].iloc[-min(21, len(d))])) / float(d["Close"].iloc[-min(21, len(d))])) * 100.0
        rs_raw = 0.6 * ret_3m + 0.4 * ret_1m

        # Purple dots in 4M: |Pct| >= 5% and Volume >= 500,000
        pdots = w4[(w4["Pct"].abs() >= 5.0) & (w4["Volume"] >= 500000)]
        purple_dots_4m = int(len(pdots))

        last_bar_range = round(float(last["RangePct"]) if np.isfinite(last["RangePct"]) else 0.0, 2)

        sma10 = float(last["SMA10"]) if np.isfinite(last["SMA10"]) else c_val
        sma20 = float(last["SMA20"]) if np.isfinite(last["SMA20"]) else c_val
        sma20_prev5 = float(d["SMA20"].iloc[-6]) if len(d) >= 6 and np.isfinite(d["SMA20"].iloc[-6]) else sma20
        ema21 = float(last["EMA21"])
        ema50 = float(last["EMA50"])
        ema200 = float(last["EMA200"]) if len(d) >= 180 else float(close.mean())

        above_10 = c_val > sma10
        above_20 = c_val > sma20
        sma20_rising = sma20 > sma20_prev5
        above_21 = c_val > ema21
        above_50 = c_val > ema50
        above_200 = c_val > ema200

        # VCP contraction check: 3-day avg range < 65% of prior 5-day avg range OR tight inside bar on lower vol
        r_prev5 = float(d.iloc[-8:-3]["RangePct"].mean()) if len(d) >= 10 else last_bar_range
        r_last3 = float(d.iloc[-3:]["RangePct"].mean())
        inside_bar = (float(last["High"]) <= float(prev["High"])) and (float(last["Low"]) >= float(prev["Low"]))
        vol_drying = last_vol < avg_vol_30
        vcp_contracting = bool((r_last3 < r_prev5 * 0.75 and last_bar_range <= 4.5) or (inside_bar and last_bar_range <= 4.0 and vol_drying))

        # --- Detect Entry Signals (Himanshu 5 Entries + Manas Signals) ---
        signals: List[str] = []

        # 1. Standard Breakout: clears or within 1.5% of prior 60-day high on >=1.5x volume
        prev_60_hi = float(d.iloc[-61:-1]["High"].max()) if len(d) >= 62 else float(d.iloc[:-1]["High"].max())
        if c_val >= prev_60_hi * 0.995 and day_chg > 1.5 and rvol_30 >= 1.3:
            signals.append("STANDARD_BREAKOUT")

        # 2. Pivot Breakout (Low Cheat): below 60D high, tight 4-6% box over last 5-8 days near 21/50 EMA, breaking out or super tight ready
        box_df = d.iloc[-8:-1]
        box_hi = float(box_df["High"].max())
        box_lo = float(box_df["Low"].min())
        box_pct = ((box_hi - box_lo) / box_lo) * 100.0 if box_lo > 0 else 99.0
        near_21_50 = abs(c_val - ema21) / ema21 <= 0.06 or abs(c_val - ema50) / ema50 <= 0.06
        if c_val < prev_60_hi * 0.98 and box_pct <= 7.0 and near_21_50 and (c_val > box_hi or (last_bar_range <= 3.0 and vol_drying)):
            signals.append("PIVOT_BREAKOUT")

        # 3. Pullback Entry: prior rally >= 20%, price within 3.5% of 21 or 50 EMA and bouncing green today
        near_ema = (abs(float(last["Low"]) - ema21) / ema21 <= 0.03) or (abs(float(last["Low"]) - ema50) / ema50 <= 0.035)
        if rally_4m_pct >= 20.0 and near_ema and float(last["Close"]) > float(last["Open"]) and day_chg >= 0.3 and (above_21 or above_50):
            signals.append("PULLBACK_EMA")

        # 4. Shakeout Entry ("Bear Trap"): dipped below 21 or 50 EMA in last 4 days and reclaimed above today/yesterday
        recent4 = d.iloc[-5:-1]
        dipped_21 = bool((recent4["Close"] < recent4["EMA21"]).any()) and c_val > ema21
        dipped_50 = bool((recent4["Close"] < recent4["EMA50"]).any()) and c_val > ema50
        if (dipped_21 or dipped_50) and day_chg > 0.5:
            signals.append("SHAKEOUT")

        # 5. Gap-Up Entry: gap >= 3% in today or last 2 sessions and closing above gap candle low
        gap_today = float(last["GapPct"]) if np.isfinite(last["GapPct"]) else 0.0
        gap_prev = float(prev["GapPct"]) if np.isfinite(prev["GapPct"]) else 0.0
        if (gap_today >= 3.0 and c_val >= float(last["Low"])) or (gap_prev >= 3.0 and c_val >= float(prev["Low"])):
            signals.append("GAP_UP")

        # 6. Manas Strong Start (Gap-Up > 0.2% + Open within 1% of Low + Close > Prev High)
        open_low_diff = ((float(last["Open"]) - float(last["Low"])) / float(last["Low"])) * 100.0 if float(last["Low"]) > 0 else 99.0
        if gap_today >= 0.2 and open_low_diff <= 1.0 and c_val > float(prev["High"]):
            signals.append("STRONG_START")

        # 7. Manas 1-Month High (Weak-Market Turnaround Scan)
        prev_21_hi = float(d.iloc[-22:-1]["High"].max()) if len(d) >= 23 else float(d.iloc[:-1]["High"].max())
        if c_val > prev_21_hi:
            signals.append("ONE_MONTH_HIGH")

        # 8. Manas Climax Reversal (4+ consecutive red days & stretched >= 15% below 20 SMA)
        last4 = d.tail(4)
        four_red = bool((last4["Close"] < last4["Open"]).all())
        stretch_below_20 = ((sma20 - c_val) / sma20) * 100.0 if sma20 > 0 else 0.0
        if four_red and stretch_below_20 >= 15.0:
            signals.append("CLIMAX_REVERSAL")

        # Suggested SL % = LOD % (clamped 1.5% - 6%) & Himanshu Position Size (100 / SL%) * 0.5 (for 0.5% risk) or 1% risk
        lod_sl = ((c_val - float(last["Low"])) / c_val) * 100.0
        suggested_sl = round(min(max(lod_sl, 2.0), 6.0), 1)
        pos_size_1pct = round(min(100.0 / suggested_sl, 35.0), 1)

        return {
            "symbol": sym,
            "company_name": name or sym,
            "sector": sector,
            "close": round(c_val, 2),
            "day_change_pct": day_chg,
            "volume": last_vol,
            "avg_vol_30d": int(avg_vol_30),
            "rvol_30d": rvol_30,
            "turnover_cr": avg_turnover_cr,
            "perf_1m_pct": round(ret_1m, 1),
            "perf_3m_pct": round(ret_3m, 1),
            "rally_4m_pct": rally_4m_pct,
            "pullback_pct": pullback_pct,
            "rs_raw": rs_raw,
            "purple_dots_4m": purple_dots_4m,
            "last_bar_range_pct": last_bar_range,
            "above_10_sma": above_10,
            "above_20_sma": above_20,
            "sma_20_rising": sma20_rising,
            "above_21_ema": above_21,
            "above_50_ema": above_50,
            "above_200_ema": above_200,
            "vcp_contracting": vcp_contracting,
            "suggested_sl_pct": suggested_sl,
            "pos_size_1pct_risk": pos_size_1pct,
            "entry_signals": signals,
            "as_of_date": d.index[-1].strftime("%Y-%m-%d") if hasattr(d.index[-1], "strftime") else str(d.index[-1])[:10],
        }

    def run_custom_scan(self, req: CustomScanRequest) -> CustomScanResponse:
        universe = self._get_universe_stocks(req.universe_limit)
        symbols = [u[0] for u in universe]
        meta_map = {u[0]: (u[1], u[2]) for u in universe}

        frames, idx_df, from_cache, cache_age = self._load_or_fetch_market_data(symbols, req.force_refresh)

        evaluated: List[Dict[str, Any]] = []
        for sym in symbols:
            df = frames.get(sym)
            if df is None:
                continue
            cname, sec = meta_map.get(sym, (sym, None))
            m = self._compute_metrics(sym, cname, sec, df)
            if m:
                evaluated.append(m)

        # Compute percentile RS Score (1..99) across evaluated universe
        if evaluated:
            raws = np.array([e["rs_raw"] for e in evaluated])
            ranks = pd.Series(raws).rank(pct=True) * 99.0
            for e, r_pct in zip(evaluated, ranks):
                e["rs_score"] = round(float(max(1.0, min(99.0, r_pct))), 1)

        # Market Environment Summary
        total_eval = len(evaluated)
        pct_abv_20 = round((sum(1 for e in evaluated if e["above_20_sma"]) / total_eval) * 100.0, 1) if total_eval else 0.0
        pct_abv_200 = round((sum(1 for e in evaluated if e["above_200_ema"]) / total_eval) * 100.0, 1) if total_eval else 0.0
        as_of = evaluated[0]["as_of_date"] if evaluated else datetime.now().strftime("%Y-%m-%d")

        idx_close = None
        idx_sma20 = None
        idx_abv = None
        if idx_df is not None and len(idx_df) >= 20:
            idx_close = round(float(idx_df["Close"].iloc[-1]), 1)
            idx_sma20 = round(float(idx_df["Close"].rolling(20).mean().iloc[-1]), 1)
            idx_abv = bool(idx_close > idx_sma20)

        # Apply Filters
        matched: List[CustomScanStockResult] = []
        for e in evaluated:
            if req.min_price is not None and e["close"] < req.min_price:
                continue
            if req.max_price is not None and e["close"] > req.max_price:
                continue
            if req.min_day_change_pct is not None and e["day_change_pct"] < req.min_day_change_pct:
                continue
            if req.min_avg_vol_30d is not None and e["avg_vol_30d"] < req.min_avg_vol_30d:
                continue
            if req.min_rvol_30d is not None and e["rvol_30d"] < req.min_rvol_30d:
                continue
            if req.min_turnover_cr is not None and e["turnover_cr"] < req.min_turnover_cr:
                continue
            if req.min_perf_1m_pct is not None and e["perf_1m_pct"] < req.min_perf_1m_pct:
                continue
            if req.min_perf_3m_pct is not None and e["perf_3m_pct"] < req.min_perf_3m_pct:
                continue
            if req.min_rally_4m_pct is not None and e["rally_4m_pct"] < req.min_rally_4m_pct:
                continue
            if req.max_pullback_pct is not None and e["pullback_pct"] > req.max_pullback_pct:
                continue
            if req.min_rs_score is not None and e["rs_score"] < req.min_rs_score:
                continue
            if req.above_10_sma and not e["above_10_sma"]:
                continue
            if req.above_20_sma and not e["above_20_sma"]:
                continue
            if req.sma_20_rising and not e["sma_20_rising"]:
                continue
            if req.above_21_ema and not e["above_21_ema"]:
                continue
            if req.above_50_ema and not e["above_50_ema"]:
                continue
            if req.above_200_ema and not e["above_200_ema"]:
                continue
            if req.min_purple_dots_4m is not None and e["purple_dots_4m"] < req.min_purple_dots_4m:
                continue
            if req.max_last_bar_range_pct is not None and e["last_bar_range_pct"] > req.max_last_bar_range_pct:
                continue
            if req.require_vcp_contraction and not e["vcp_contracting"]:
                continue

            if req.entry_signals:
                sig_set = set(e["entry_signals"])
                req_set = set(req.entry_signals)
                if req.signal_mode == "ALL":
                    if not req_set.issubset(sig_set):
                        continue
                else:
                    if not (req_set & sig_set):
                        continue

            matched.append(CustomScanStockResult(**{k: v for k, v in e.items() if k not in ("rs_raw", "as_of_date")}))

        # Sort cleanly by RS Score descending, then RVOL descending
        matched.sort(key=lambda x: (x.rs_score, x.rvol_30d), reverse=True)

        return CustomScanResponse(
            total_scanned=total_eval,
            total_matched=len(matched),
            from_cache=from_cache,
            cache_age_minutes=cache_age,
            market_environment=MarketEnvironmentSummary(
                index_close=idx_close,
                index_sma_20=idx_sma20,
                index_above_20_sma=idx_abv,
                pct_above_20_sma=pct_abv_20,
                pct_above_200_ema=pct_abv_200,
                total_evaluated=total_eval,
                as_of_date=as_of,
            ),
            results=matched,
        )

