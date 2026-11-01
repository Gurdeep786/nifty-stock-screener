from typing import Dict, Any, List, Optional
from datetime import date, datetime, timezone
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.repositories.indicator_repo import IndicatorRepository
from app.repositories.screening_repo import ScreeningRepository
from app.engine.trend_detector import TrendDetector
from app.engine.breakout_detector import BreakoutDetector
from app.engine.price_volume import PriceVolumeAnalyzer
from app.engine.rejection_engine import RejectionEngine
from app.engine.scoring import TechnicalScoringEngine
from app.engine.explainability import ExplainabilityEngine
from app.engine.liquidity_engine import CRORE_INR
from app.providers.intraday_base import NullIntradayDataProvider
from app.models.screening import ScreeningResult
from app.core.logging import logger


class DiscoveryService:
    """Orchestrates end-to-end technical discovery screening, ranking, and explainability."""

    def __init__(self, db: Session):
        self.db = db
        self.stock_repo = StockRepository(db)
        self.price_repo = PriceRepository(db)
        self.indicator_repo = IndicatorRepository(db)
        self.screening_repo = ScreeningRepository(db)

    def run_discovery_scan(
        self,
        strategy_name: str = "SWING",
        as_of_date: Optional[date] = None
    ) -> Dict[str, Any]:
        """Runs discovery scan across the universe and produces ranked candidates."""
        logger.info(f"Initiating technical discovery scan for strategy: {strategy_name}")

        # Intraday Check: Refuse to fabricate intraday data without authorized live provider
        if strategy_name.upper() == "INTRADAY":
            intraday_provider = NullIntradayDataProvider()
            if not intraday_provider.is_authorized():
                logger.warning("Intraday scan requested without an authorized intraday data provider.")
                return {
                    "status": "UNAVAILABLE",
                    "message": (
                        "Live intraday analysis is unavailable. An authorised real-time market data feed "
                        "is required. Daily historical EOD candles cannot be used for live intraday execution. "
                        "Use strategy 'EOD_INTRADAY_WATCHLIST' for historical research."
                    ),
                    "run_id": None,
                    "total_scanned": 0,
                    "total_selected": 0,
                    "total_rejected": 0,
                    "top_candidates": []
                }

        config = self.screening_repo.get_or_create_default_config()
        weights = config.weights
        thresholds = config.thresholds

        max_market_date = self.price_repo.get_max_trading_date()
        scan_date = as_of_date or max_market_date or datetime.now(timezone.utc).date()
        screening_run = self.screening_repo.create_screening_run(
            run_date=scan_date,
            parameters={"strategy": strategy_name, "weights": weights, "thresholds": thresholds}
        )

        stocks = self.stock_repo.list_stocks(is_active=True)
        results: List[ScreeningResult] = []

        total_scanned = len(stocks)
        selected_count = 0
        rejected_count = 0

        for stock in stocks:
            # Strictly filter price history to scan_date to eliminate future-data leakage
            price_hist = self.price_repo.get_price_history(stock.symbol, to_date=scan_date)
            if price_hist.empty:
                rejected_count += 1
                res = ScreeningResult(
                    run_id=screening_run.id,
                    symbol=stock.symbol,
                    trading_date=scan_date,
                    strategy_type=strategy_name,
                    rank_category="REJECTED",
                    final_score=0.0,
                    confidence_score=0.0,
                    risk_score=100.0,
                    is_selected=False,
                    rejection_reason="No historical market price data available in database."
                )
                results.append(res)
                continue

            latest_price = price_hist.iloc[-1]
            price_date = latest_price["Date"]
            total_sessions = len(price_hist)

            # Match indicator, volume, and liquidity records strictly by price trading date
            latest_ind = self.indicator_repo.get_indicators_for_date(stock.symbol, price_date)
            latest_vol = self.indicator_repo.get_volume_analysis_for_date(stock.symbol, price_date)
            latest_liq = self.indicator_repo.get_liquidity_analysis_for_date(stock.symbol, price_date)

            is_aligned = bool(latest_ind is not None and latest_vol is not None and latest_liq is not None)
            freshness_status = "ALIGNED"
            if not is_aligned:
                freshness_status = "MISALIGNED"
            elif (scan_date - price_date).days > 7:
                freshness_status = "STALE"

            # Genuine 20-day turnover (strictly requires 20 sessions)
            avg_turnover = float(latest_liq.avg_turnover_20d) if (latest_liq and latest_liq.avg_turnover_20d is not None) else None
            turnover_cr = (avg_turnover / CRORE_INR) if avg_turnover is not None else None
            atr_pct = float(latest_ind.atr_pct) if (latest_ind and latest_ind.atr_pct is not None) else None
            quality_status = str(latest_price.get("Quality_Status", "CLEAN"))

            # Step 1: Evaluate eligibility via Rejection Engine
            is_eligible, rejection_reason, base_confidence = RejectionEngine.evaluate_eligibility(
                total_sessions=total_sessions,
                latest_date=price_date,
                avg_turnover_20d=avg_turnover,
                quality_status=quality_status,
                atr_pct=atr_pct,
                is_active=stock.is_active,
                status=stock.status,
                min_turnover_cr=thresholds.get("min_turnover_cr", 1.0),
                reference_date=scan_date,
                is_aligned=is_aligned
            )

            if not is_eligible:
                rejected_count += 1
                res = ScreeningResult(
                    run_id=screening_run.id,
                    symbol=stock.symbol,
                    trading_date=price_date,
                    strategy_type=strategy_name,
                    rank_category="REJECTED",
                    final_score=0.0,
                    confidence_score=base_confidence,
                    risk_score=90.0,
                    is_selected=False,
                    rejection_reason=rejection_reason,
                    technical_snapshot={
                        "latest_close": float(latest_price["Close"]),
                        "turnover_cr": round(turnover_cr, 2) if turnover_cr is not None else None,
                        "data_date": str(price_date),
                        "freshness_status": freshness_status
                    }
                )
                results.append(res)
                continue

            # Step 2: Signal & Technical Extraction without artificial defaults
            close = float(latest_price["Close"])
            open_p = float(latest_price["Open"])
            high = float(latest_price["High"])
            low = float(latest_price["Low"])

            ema_20 = float(latest_ind.ema_20) if (latest_ind and latest_ind.ema_20 is not None) else None
            ema_50 = float(latest_ind.ema_50) if (latest_ind and latest_ind.ema_50 is not None) else None
            ema_200 = float(latest_ind.ema_200) if (latest_ind and latest_ind.ema_200 is not None) else None

            # Retrieve prior session's indicators strictly on or before price_date
            recent_inds = self.indicator_repo.get_recent_indicators(stock.symbol, limit=2, to_date=price_date)
            prior_ind = recent_inds[1] if len(recent_inds) > 1 else None
            ema_20_prior = float(prior_ind.ema_20) if (prior_ind and prior_ind.ema_20 is not None) else None

            adx_14 = float(latest_ind.adx_14) if (latest_ind and latest_ind.adx_14 is not None) else None
            plus_di = float(latest_ind.plus_di_14) if (latest_ind and latest_ind.plus_di_14 is not None) else None
            minus_di = float(latest_ind.minus_di_14) if (latest_ind and latest_ind.minus_di_14 is not None) else None
            rsi_14 = float(latest_ind.rsi_14) if (latest_ind and latest_ind.rsi_14 is not None) else None
            macd_hist = float(latest_ind.macd_hist) if (latest_ind and latest_ind.macd_hist is not None) else None
            roc_10 = float(latest_ind.roc_10) if (latest_ind and latest_ind.roc_10 is not None) else None
            atr_14 = float(latest_ind.atr_14) if (latest_ind and latest_ind.atr_14 is not None) else None

            rvol_20 = float(latest_vol.rvol_20) if (latest_vol and latest_vol.rvol_20 is not None) else None
            vol_pct = float(latest_vol.volume_percentile_60) if (latest_vol and latest_vol.volume_percentile_60 is not None) else None
            vol_accel = float(latest_vol.vol_accel_5_20) if (latest_vol and latest_vol.vol_accel_5_20 is not None) else None
            is_bullish_exp = bool(latest_vol.vol_expansion_bullish) if (latest_vol and latest_vol.vol_expansion_bullish is not None) else False
            is_bearish_exp = bool(latest_vol.vol_expansion_bearish) if (latest_vol and latest_vol.vol_expansion_bearish is not None) else False

            res_20 = float(latest_ind.high_20d) if (latest_ind and latest_ind.high_20d is not None) else None
            sup_20 = float(latest_ind.low_20d) if (latest_ind and latest_ind.low_20d is not None) else None
            res_50 = float(latest_ind.high_50d) if (latest_ind and latest_ind.high_50d is not None) else None
            sup_50 = float(latest_ind.low_50d) if (latest_ind and latest_ind.low_50d is not None) else None

            # Detect missing indicators and penalize confidence score
            missing_indicators = []
            if ema_20 is None: missing_indicators.append("EMA 20")
            if ema_50 is None: missing_indicators.append("EMA 50")
            if rsi_14 is None: missing_indicators.append("RSI 14")
            if rvol_20 is None: missing_indicators.append("RVOL 20")
            if atr_14 is None: missing_indicators.append("ATR 14")
            if adx_14 is None: missing_indicators.append("ADX 14")
            if res_20 is None: missing_indicators.append("20d Resistance")
            if sup_20 is None: missing_indicators.append("20d Support")

            confidence_score = max(0.0, base_confidence - (len(missing_indicators) * 12.0))

            # Run detection engines
            breakout_rvol_threshold = float(thresholds.get("breakout_rvol_threshold", 1.5))
            trend_res = TrendDetector.detect_trend(
                close=close, ema_20=ema_20, ema_50=ema_50, ema_200=ema_200,
                ema_20_prior=ema_20_prior, adx_14=adx_14, plus_di=plus_di, minus_di=minus_di, rsi_14=rsi_14
            )
            breakout_res = BreakoutDetector.evaluate_breakout(
                high=high, low=low, close=close, open_p=open_p,
                resistance_20=res_20, support_20=sup_20,
                resistance_50=res_50, support_50=sup_50,
                rvol_20=rvol_20, atr_14=atr_14,
                min_rvol_threshold=breakout_rvol_threshold
            )
            # Calculate standard daily percentage change (close-to-close) and retain candle change (open-to-close)
            if len(price_hist) >= 2:
                prev_price = price_hist.iloc[-2]
                prev_close = float(prev_price["Close"])
                daily_pct_change = float((close - prev_close) / prev_close) * 100.0 if prev_close > 0 else 0.0
            else:
                daily_pct_change = None

            candle_pct_change = float((close - open_p) / open_p) * 100.0 if open_p > 0 else 0.0
            effective_pct_change = daily_pct_change if daily_pct_change is not None else candle_pct_change

            pv_res = PriceVolumeAnalyzer.analyze_relationship(
                pct_change=effective_pct_change,
                rvol_20=rvol_20,
                vol_percentile=vol_pct,
                atr_pct=atr_pct
            )

            # Step 3: Compute Bullish and Bearish Scores with Dynamic Renormalisation
            effective_atr = atr_14 if (atr_14 is not None and atr_14 > 0) else None
            dist_ema20_atr = ((close - ema_20) / effective_atr) if (ema_20 is not None and effective_atr is not None) else None
            is_failed_brk = (breakout_res["breakout_state"] == "FAILED_BREAKOUT")
            is_failed_bkd = (breakout_res["breakout_state"] == "FAILED_BREAKDOWN")

            bullish_scores = TechnicalScoringEngine.compute_all_scores(
                trend_score=trend_res["bullish_trend_score"],
                rsi_14=rsi_14,
                macd_hist=macd_hist,
                roc_10=roc_10,
                rvol_20=rvol_20,
                vol_percentile=vol_pct,
                vol_accel=vol_accel,
                is_bullish_expansion=is_bullish_exp,
                avg_turnover_inr=avg_turnover,
                breakout_score=breakout_res["bullish_breakout_score"],
                atr_pct=atr_pct,
                dist_ema20_atr=dist_ema20_atr,
                is_failed_breakout=is_failed_brk,
                direction="BULLISH",
                custom_weights=weights
            )

            bearish_scores = TechnicalScoringEngine.compute_all_scores(
                trend_score=trend_res["bearish_trend_score"],
                rsi_14=rsi_14,
                macd_hist=macd_hist,
                roc_10=roc_10,
                rvol_20=rvol_20,
                vol_percentile=vol_pct,
                vol_accel=vol_accel,
                is_bullish_expansion=is_bearish_exp,
                avg_turnover_inr=avg_turnover,
                breakout_score=breakout_res["bearish_breakdown_score"],
                atr_pct=atr_pct,
                dist_ema20_atr=dist_ema20_atr,
                is_failed_breakout=is_failed_bkd,
                direction="BEARISH",
                custom_weights=weights
            )

            # Step 4: Directional Opportunity Evaluation
            min_opp_threshold = float(thresholds.get("min_opportunity_score", 60.0))
            max_risk_threshold = float(thresholds.get("max_risk_score", 75.0))
            has_complete_data = (confidence_score >= 50.0) and (ema_20 is not None) and (rvol_20 is not None) and (atr_14 is not None)

            # Bullish Criteria
            has_bullish_trend = trend_res["trend_state"] in ["STRONG_BULLISH", "BULLISH", "EARLY_BULLISH"]
            has_bullish_breakout = breakout_res["breakout_state"] in ["CONFIRMED_BREAKOUT", "BREAKOUT_CANDIDATE", "BREAKOUT_RETEST", "APPROACHING"]
            has_bullish_vol = (rvol_20 is not None and rvol_20 >= 1.2) or is_bullish_exp or (vol_pct is not None and vol_pct >= 75.0)

            is_bullish_opportunity = bool(
                (has_bullish_trend or has_bullish_breakout) and
                has_bullish_vol and
                bullish_scores["technical_opportunity_score"] >= min_opp_threshold and
                bullish_scores["risk_score"] <= max_risk_threshold and
                has_complete_data
            )

            # Bearish Criteria
            has_bearish_trend = trend_res["trend_state"] in ["STRONG_BEARISH", "BEARISH", "EARLY_BEARISH"]
            has_bearish_breakdown = breakout_res["breakout_state"] in ["CONFIRMED_BREAKDOWN", "BREAKDOWN_CANDIDATE", "BREAKDOWN_RETEST", "APPROACHING_SUPPORT"]
            has_bearish_vol = (rvol_20 is not None and rvol_20 >= 1.2) or is_bearish_exp or (vol_pct is not None and vol_pct >= 75.0)

            is_bearish_opportunity = bool(
                (has_bearish_trend or has_bearish_breakdown) and
                has_bearish_vol and
                bearish_scores["technical_opportunity_score"] >= min_opp_threshold and
                bearish_scores["risk_score"] <= max_risk_threshold and
                has_complete_data
            )

            # Strategy Directional Resolution
            strat_upper = strategy_name.upper()
            if strat_upper in ["BEARISH", "SHORT", "MOMENTUM_BREAKDOWN"]:
                chosen_dir = "BEARISH"
                chosen_scores = bearish_scores
                is_selected = is_bearish_opportunity
                if breakout_res["breakout_state"] in ["CONFIRMED_BREAKDOWN", "BREAKDOWN_CANDIDATE", "BREAKDOWN_RETEST"]:
                    rank_cat = "MOMENTUM_BREAKDOWN"
                elif is_bearish_opportunity:
                    rank_cat = "BEARISH_TREND"
                else:
                    rank_cat = "WATCHLIST"
            elif strat_upper in ["BULLISH", "MOMENTUM_BREAKOUT"]:
                chosen_dir = "BULLISH"
                chosen_scores = bullish_scores
                is_selected = is_bullish_opportunity
                if breakout_res["breakout_state"] in ["CONFIRMED_BREAKOUT", "BREAKOUT_CANDIDATE", "BREAKOUT_RETEST"]:
                    rank_cat = "MOMENTUM_BREAKOUT"
                elif is_bullish_opportunity:
                    rank_cat = "BULLISH_TREND"
                else:
                    rank_cat = "WATCHLIST"
            else:
                # Default SWING / ALL: Decouple Bullish vs Bearish based on genuine technical setups
                if is_bullish_opportunity and not is_bearish_opportunity:
                    chosen_dir = "BULLISH"
                    chosen_scores = bullish_scores
                    is_selected = True
                    rank_cat = "MOMENTUM_BREAKOUT" if has_bullish_breakout else "BULLISH_TREND"
                elif is_bearish_opportunity and not is_bullish_opportunity:
                    chosen_dir = "BEARISH"
                    chosen_scores = bearish_scores
                    is_selected = True
                    rank_cat = "MOMENTUM_BREAKDOWN" if has_bearish_breakdown else "BEARISH_TREND"
                elif is_bullish_opportunity and is_bearish_opportunity:
                    # Pick direction with stronger opportunity conviction
                    if bullish_scores["technical_opportunity_score"] >= bearish_scores["technical_opportunity_score"]:
                        chosen_dir = "BULLISH"
                        chosen_scores = bullish_scores
                        is_selected = True
                        rank_cat = "BULLISH_TREND"
                    else:
                        chosen_dir = "BEARISH"
                        chosen_scores = bearish_scores
                        is_selected = True
                        rank_cat = "BEARISH_TREND"
                else:
                    # Neither direction confirmed
                    is_selected = False
                    if bullish_scores["technical_opportunity_score"] >= bearish_scores["technical_opportunity_score"]:
                        chosen_dir = "BULLISH"
                        chosen_scores = bullish_scores
                    else:
                        chosen_dir = "BEARISH"
                        chosen_scores = bearish_scores

                    if (rvol_20 is not None and rvol_20 >= 2.0) or (vol_pct is not None and vol_pct >= 85.0):
                        rank_cat = "VOLUME_EXPANSION"
                    else:
                        rank_cat = "WATCHLIST"

            # Step 5: Explainability with N/A formatting
            explanation = ExplainabilityEngine.generate_selection_explanation(
                symbol=stock.symbol,
                opportunity_score=chosen_scores["technical_opportunity_score"],
                risk_score=chosen_scores["risk_score"],
                trend_state=trend_res["trend_state"],
                breakout_state=breakout_res["breakout_state"],
                rvol_20=rvol_20,
                turnover_cr=turnover_cr,
                rsi_14=rsi_14,
                adx_14=adx_14,
                pv_pattern=pv_res["pattern"],
                trend_evidence=trend_res["evidence"],
                breakout_evidence=breakout_res["evidence"],
                direction=chosen_dir
            )

            selection_reason = None
            if not is_selected:
                if not has_complete_data:
                    selection_reason = f"Data confidence below threshold due to missing: {', '.join(missing_indicators)}"
                elif chosen_scores["technical_opportunity_score"] < min_opp_threshold:
                    selection_reason = f"Technical opportunity score ({chosen_scores['technical_opportunity_score']:.1f}) below threshold ({min_opp_threshold:.1f})"
                elif chosen_scores["risk_score"] > max_risk_threshold:
                    selection_reason = f"Risk score ({chosen_scores['risk_score']:.1f}) exceeds maximum threshold ({max_risk_threshold:.1f})"
                else:
                    selection_reason = f"No confirmed {chosen_dir.lower()} technical setup (trend/breakout or volume confirmation absent)"

            snapshot = {
                "close": close,
                "pct_change": round(effective_pct_change, 2),
                "daily_pct_change": round(daily_pct_change, 2) if daily_pct_change is not None else None,
                "candle_pct_change": round(candle_pct_change, 2),
                "volume": int(latest_price["Volume"]),
                "turnover_cr": round(turnover_cr, 2) if turnover_cr is not None else None,
                "rvol_20": round(rvol_20, 2) if rvol_20 is not None else None,
                "rsi_14": round(rsi_14, 2) if rsi_14 is not None else None,
                "trend_state": trend_res["trend_state"],
                "breakout_state": breakout_res["breakout_state"],
                "scores": chosen_scores,
                "bullish_opportunity_score": bullish_scores["technical_opportunity_score"],
                "bearish_opportunity_score": bearish_scores["technical_opportunity_score"],
                "direction": chosen_dir,
                "freshness_status": freshness_status,
                "data_date": str(price_date)
            }

            res = ScreeningResult(
                run_id=screening_run.id,
                symbol=stock.symbol,
                trading_date=price_date,
                strategy_type=strategy_name,
                rank_category=rank_cat,
                final_score=chosen_scores["technical_opportunity_score"],
                confidence_score=confidence_score,
                risk_score=chosen_scores["risk_score"],
                is_selected=is_selected,
                rejection_reason=selection_reason,
                selection_evidence=explanation,
                technical_snapshot=snapshot
            )
            results.append(res)
            if is_selected:
                selected_count += 1

        # Step 6: Rank Bullish, Bearish, and Combined Candidates
        all_selected = [r for r in results if r.is_selected]
        all_selected.sort(key=lambda x: x.final_score, reverse=True)

        bullish_selected = [
            r for r in all_selected if (
                "BULLISH" in r.rank_category or r.rank_category in ["MOMENTUM_BREAKOUT", "VOLUME_EXPANSION"]
            )
        ]
        for rk, item in enumerate(bullish_selected, start=1):
            if item.technical_snapshot is not None:
                item.technical_snapshot["directional_rank"] = rk

        bearish_selected = [
            r for r in all_selected if (
                "BEARISH" in r.rank_category or r.rank_category == "MOMENTUM_BREAKDOWN"
            )
        ]
        for rk, item in enumerate(bearish_selected, start=1):
            if item.technical_snapshot is not None:
                item.technical_snapshot["directional_rank"] = rk

        # Strategy-appropriate rank_position assignment
        strat_upper = strategy_name.upper()
        if strat_upper in ["BEARISH", "SHORT", "MOMENTUM_BREAKDOWN"]:
            for rk, item in enumerate(bearish_selected, start=1):
                item.rank_position = rk
        elif strat_upper in ["BULLISH", "MOMENTUM_BREAKOUT"]:
            for rk, item in enumerate(bullish_selected, start=1):
                item.rank_position = rk
        else:
            # Combined discovery (SWING / ALL): Combined rank ordered descending by final_score
            for rk, item in enumerate(all_selected, start=1):
                item.rank_position = rk
                if item.technical_snapshot is not None:
                    item.technical_snapshot["combined_rank"] = rk

        # Ensure any remaining unranked selected candidates have a fallback rank
        for rk, item in enumerate(all_selected, start=1):
            if item.rank_position is None:
                item.rank_position = rk

        # Persist all results
        self.screening_repo.save_screening_results(results)
        self.screening_repo.complete_screening_run(
            run_id=screening_run.id,
            total_scanned=total_scanned,
            total_selected=selected_count,
            total_rejected=rejected_count
        )

        logger.info(f"Discovery scan complete: {total_scanned} scanned, {selected_count} selected, {rejected_count} rejected.")

        return {
            "run_id": screening_run.id,
            "status": "COMPLETED",
            "total_scanned": total_scanned,
            "total_selected": selected_count,
            "total_rejected": rejected_count,
            "top_bullish_candidates": [
                {
                    "rank": r.rank_position,
                    "symbol": r.symbol,
                    "score": r.final_score,
                    "category": r.rank_category,
                    "risk": r.risk_score
                } for r in bullish_selected[:10]
            ],
            "top_bearish_candidates": [
                {
                    "rank": r.rank_position,
                    "symbol": r.symbol,
                    "score": r.final_score,
                    "category": r.rank_category,
                    "risk": r.risk_score
                } for r in bearish_selected[:10]
            ],
            "top_candidates": [
                {
                    "rank": idx + 1,
                    "symbol": r.symbol,
                    "score": r.final_score,
                    "category": r.rank_category,
                    "risk": r.risk_score
                } for idx, r in enumerate(all_selected[:10])
            ]
        }

