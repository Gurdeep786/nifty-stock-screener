import numpy as np
import pandas as pd
from typing import Tuple, List, Dict, Any
from app.core.logging import logger


class OHLCVValidator:
    """Validates raw OHLCV market data and assigns data quality statuses."""

    @staticmethod
    def validate_record(
        open_p: float,
        high_p: float,
        low_p: float,
        close_p: float,
        volume: int,
        adj_close: float = None,
        traded_value: float = None
    ) -> Tuple[bool, str, float]:
        """
        Validates a single OHLCV record.
        Returns:
            is_valid (bool): Whether the record should be kept
            quality_status (str): CLEAN, ZERO_VOLUME, OUTLIER_SPIKE, or OHLC_INVALID
            computed_traded_value (float): Verified or calculated turnover in INR
        """
        # Rule 1: Check for NaN or non-positive price values
        if any(p is None or np.isnan(p) or p <= 0 for p in [open_p, high_p, low_p, close_p]):
            return False, "OHLC_INVALID", 0.0

        # Rule 2: Check OHLC geometric consistency
        # High must be >= Open, Close, Low. Low must be <= Open, Close, High.
        if not (high_p >= low_p and high_p >= open_p and high_p >= close_p and
                low_p <= open_p and low_p <= close_p):
            return False, "OHLC_INVALID", 0.0

        # Rule 3: Check Volume
        if volume is None or np.isnan(volume) or volume < 0:
            return False, "OHLC_INVALID", 0.0

        if volume == 0:
            # Not rejected, but flagged as ZERO_VOLUME
            val = traded_value if (traded_value is not None and not np.isnan(traded_value)) else 0.0
            return True, "ZERO_VOLUME", float(val)

        # Rule 4: Compute traded value consistently (Turnover in INR)
        computed_turnover = traded_value
        if computed_turnover is None or np.isnan(computed_turnover) or computed_turnover <= 0:
            computed_turnover = float(close_p * volume)
        else:
            computed_turnover = float(computed_turnover)

        # Rule 5: Detect extreme unadjusted anomalies / bad ticks (e.g., High > 10x Low in a single normal session)
        if high_p > 10.0 * low_p:
            return True, "OUTLIER_SPIKE", computed_turnover

        return True, "CLEAN", computed_turnover

    @classmethod
    def validate_dataframe(cls, df: pd.DataFrame, symbol: str) -> Tuple[pd.DataFrame, Dict[str, Any]]:
        """
        Validates an entire OHLCV DataFrame for a symbol.
        Removes invalid records without fabricating data.
        Returns cleaned DataFrame and quality audit metrics.
        """
        if df.empty:
            return df, {
                "total_rows": 0,
                "clean_rows": 0,
                "zero_volume_rows": 0,
                "invalid_rows": 0,
                "outlier_rows": 0,
                "quality_score": 0.0
            }

        required_cols = ["Open", "High", "Low", "Close", "Volume"]
        for col in required_cols:
            if col not in df.columns:
                raise ValueError(f"Missing mandatory OHLCV column '{col}' for symbol {symbol}")

        cleaned_records = []
        clean_count = 0
        zero_vol_count = 0
        invalid_count = 0
        outlier_count = 0

        for idx, row in df.iterrows():
            o = float(row["Open"]) if pd.notnull(row["Open"]) else None
            h = float(row["High"]) if pd.notnull(row["High"]) else None
            l = float(row["Low"]) if pd.notnull(row["Low"]) else None
            c = float(row["Close"]) if pd.notnull(row["Close"]) else None
            v = int(row["Volume"]) if pd.notnull(row["Volume"]) else None
            ac = float(row["Adj Close"]) if "Adj Close" in df.columns and pd.notnull(row["Adj Close"]) else c
            tv = float(row["Traded_Value"]) if "Traded_Value" in df.columns and pd.notnull(row["Traded_Value"]) else None

            is_valid, q_status, turnover = cls.validate_record(o, h, l, c, v, ac, tv)

            if not is_valid:
                invalid_count += 1
                continue  # Never fabricate or inject artificial prices

            if q_status == "CLEAN":
                clean_count += 1
            elif q_status == "ZERO_VOLUME":
                zero_vol_count += 1
            elif q_status == "OUTLIER_SPIKE":
                outlier_count += 1

            rec = {
                "Date": idx if not isinstance(idx, (int, np.integer)) else row.get("Date"),
                "Open": o,
                "High": h,
                "Low": l,
                "Close": c,
                "Adj_Close": ac,
                "Volume": v,
                "Traded_Value": turnover,
                "Quality_Status": q_status
            }
            cleaned_records.append(rec)

        clean_df = pd.DataFrame(cleaned_records)
        total_valid = len(clean_df)
        total_raw = len(df)
        quality_score = (clean_count / total_raw * 100.0) if total_raw > 0 else 0.0

        metrics = {
            "total_rows": total_raw,
            "valid_rows": total_valid,
            "clean_rows": clean_count,
            "zero_volume_rows": zero_vol_count,
            "invalid_rows": invalid_count,
            "outlier_rows": outlier_count,
            "quality_score": round(quality_score, 2)
        }

        return clean_df, metrics

