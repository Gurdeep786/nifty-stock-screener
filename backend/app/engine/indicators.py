import numpy as np
import pandas as pd
from typing import Dict, Any, Optional


class TechnicalIndicatorEngine:
    """
    Computes standard and volatility-normalized technical indicators on daily OHLCV series.
    Guarantees causal rolling calculations without look-ahead bias.
    """

    @staticmethod
    def calculate_ema(series: pd.Series, period: int) -> pd.Series:
        """Exponential Moving Average using standard span weighting with strict warmup requirement."""
        return series.ewm(span=period, min_periods=period, adjust=False).mean()

    @staticmethod
    def calculate_sma(series: pd.Series, period: int) -> pd.Series:
        """Simple Moving Average with strict window requirement."""
        return series.rolling(window=period, min_periods=period).mean()

    @staticmethod
    def calculate_rsi(close: pd.Series, period: int = 14) -> pd.Series:
        """
        Relative Strength Index (Wilder's RSI).
        Strictly preserves NaN during the warm-up period (requires period + 1 sessions).
        """
        delta = close.diff()
        gain = delta.where(delta > 0, 0.0)
        loss = (-delta).where(delta < 0, 0.0)
        # Bar 0 has no prior bar; preserve NaN so Wilder's smoothing requires period + 1 sessions
        if len(gain) > 0:
            gain.iloc[0] = np.nan
            loss.iloc[0] = np.nan

        # Wilder's smoothing: alpha = 1 / period
        avg_gain = gain.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
        avg_loss = loss.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()

        rs = avg_gain / avg_loss.replace(0, np.nan)
        rsi = 100.0 - (100.0 / (1.0 + rs))

        # Handle zero-loss and zero-gain cases without overwriting NaN warmup bars
        rsi = rsi.where(avg_loss != 0, 100.0)
        rsi = rsi.where((avg_gain != 0) | (avg_loss != 0), 50.0)
        rsi = rsi.where(avg_gain.notnull() & avg_loss.notnull(), np.nan)
        return rsi

    @staticmethod
    def calculate_macd(
        close: pd.Series,
        fast_period: int = 12,
        slow_period: int = 26,
        signal_period: int = 9
    ) -> Dict[str, pd.Series]:
        """
        Moving Average Convergence Divergence.
        Requires slow_period + signal_period (e.g., 26 + 9 = 35) sessions for valid histogram.
        """
        ema_fast = close.ewm(span=fast_period, min_periods=fast_period, adjust=False).mean()
        ema_slow = close.ewm(span=slow_period, min_periods=slow_period, adjust=False).mean()
        macd_line = ema_fast - ema_slow
        signal_line = macd_line.ewm(span=signal_period, min_periods=signal_period, adjust=False).mean()
        histogram = macd_line - signal_line
        return {
            "macd": macd_line,
            "signal": signal_line,
            "histogram": histogram
        }

    @staticmethod
    def calculate_atr(
        high: pd.Series,
        low: pd.Series,
        close: pd.Series,
        period: int = 14
    ) -> Dict[str, pd.Series]:
        """Average True Range and ATR Percentage."""
        prev_close = close.shift(1)
        tr1 = high - low
        tr2 = (high - prev_close).abs()
        tr3 = (low - prev_close).abs()
        tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)

        # Wilder's RMA for ATR
        atr = tr.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
        atr_pct = (atr / close) * 100.0
        return {
            "true_range": tr,
            "atr": atr,
            "atr_pct": atr_pct
        }

    @staticmethod
    def calculate_adx(
        high: pd.Series,
        low: pd.Series,
        close: pd.Series,
        period: int = 14
    ) -> Dict[str, pd.Series]:
        """Average Directional Index with +DI and -DI."""
        up_move = high.diff()
        down_move = -low.diff()

        plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
        minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)

        plus_dm = pd.Series(plus_dm, index=high.index)
        minus_dm = pd.Series(minus_dm, index=high.index)
        # Bar 0 has no prior bar; preserve NaN so Wilder's smoothing requires period + 1 sessions
        if len(plus_dm) > 0:
            plus_dm.iloc[0] = np.nan
            minus_dm.iloc[0] = np.nan

        atr_dict = TechnicalIndicatorEngine.calculate_atr(high, low, close, period)
        tr = atr_dict["true_range"]

        smoothed_tr = tr.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
        smoothed_plus_dm = plus_dm.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
        smoothed_minus_dm = minus_dm.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()

        plus_di = (smoothed_plus_dm / smoothed_tr.replace(0, np.nan)) * 100.0
        minus_di = (smoothed_minus_dm / smoothed_tr.replace(0, np.nan)) * 100.0

        dx_denom = (plus_di + minus_di).replace(0, np.nan)
        dx = ((plus_di - minus_di).abs() / dx_denom) * 100.0
        adx = dx.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()

        return {
            "adx": adx,
            "plus_di": plus_di,
            "minus_di": minus_di
        }

    @staticmethod
    def calculate_bollinger_bands(
        close: pd.Series,
        period: int = 20,
        num_std: float = 2.0
    ) -> Dict[str, pd.Series]:
        """Bollinger Bands and Bandwidth."""
        middle = close.rolling(window=period, min_periods=period).mean()
        std = close.rolling(window=period, min_periods=period).std()
        upper = middle + (std * num_std)
        lower = middle - (std * num_std)
        bandwidth = ((upper - lower) / middle.replace(0, np.nan)) * 100.0
        return {
            "upper": upper,
            "middle": middle,
            "lower": lower,
            "bandwidth": bandwidth
        }

    @staticmethod
    def calculate_historical_volatility(close: pd.Series, window: int = 20) -> pd.Series:
        """Annualized historical log return volatility (252 trading days)."""
        log_ret = np.log(close / close.shift(1))
        rolling_std = log_ret.rolling(window=window, min_periods=window).std()
        return (rolling_std * np.sqrt(252.0)) * 100.0

    @staticmethod
    def calculate_structural_levels(high: pd.Series, low: pd.Series) -> Dict[str, pd.Series]:
        """
        Historical breakout and breakdown levels.
        IMPORTANT: Shifted by 1 session (shift(1)) to STRICTLY exclude the current session.
        Today's high is compared to Resistance = Max(High[t-N...t-1]).
        """
        return {
            "high_5d": high.shift(1).rolling(5, min_periods=5).max(),
            "low_5d": low.shift(1).rolling(5, min_periods=5).min(),
            "high_10d": high.shift(1).rolling(10, min_periods=10).max(),
            "low_10d": low.shift(1).rolling(10, min_periods=10).min(),
            "high_20d": high.shift(1).rolling(20, min_periods=20).max(),
            "low_20d": low.shift(1).rolling(20, min_periods=20).min(),
            "high_50d": high.shift(1).rolling(50, min_periods=50).max(),
            "low_50d": low.shift(1).rolling(50, min_periods=50).min(),
        }

    @classmethod
    def compute_all_indicators(cls, df: pd.DataFrame) -> pd.DataFrame:
        """
        Takes cleaned OHLCV DataFrame (sorted chronologically) and computes
        all required technical indicators without look-ahead bias.
        """
        if len(df) == 0:
            return pd.DataFrame()

        close = df["Close"]
        high = df["High"]
        low = df["Low"]

        out = pd.DataFrame(index=df.index)
        out["Date"] = df["Date"]

        # EMAs
        out["ema_9"] = cls.calculate_ema(close, 9)
        out["ema_20"] = cls.calculate_ema(close, 20)
        out["ema_50"] = cls.calculate_ema(close, 50)
        out["ema_100"] = cls.calculate_ema(close, 100)
        out["ema_200"] = cls.calculate_ema(close, 200)

        # SMAs
        out["sma_20"] = cls.calculate_sma(close, 20)
        out["sma_50"] = cls.calculate_sma(close, 50)
        out["sma_200"] = cls.calculate_sma(close, 200)

        # Momentum
        out["rsi_14"] = cls.calculate_rsi(close, 14)
        macd_res = cls.calculate_macd(close, 12, 26, 9)
        out["macd"] = macd_res["macd"]
        out["macd_signal"] = macd_res["signal"]
        out["macd_hist"] = macd_res["histogram"]
        out["roc_10"] = ((close - close.shift(10)) / close.shift(10).replace(0, np.nan)) * 100.0

        # ADX
        adx_res = cls.calculate_adx(high, low, close, 14)
        out["adx_14"] = adx_res["adx"]
        out["plus_di_14"] = adx_res["plus_di"]
        out["minus_di_14"] = adx_res["minus_di"]

        # Volatility
        atr_res = cls.calculate_atr(high, low, close, 14)
        out["atr_14"] = atr_res["atr"]
        out["atr_pct"] = atr_res["atr_pct"]

        bb_res = cls.calculate_bollinger_bands(close, 20, 2.0)
        out["bb_upper"] = bb_res["upper"]
        out["bb_middle"] = bb_res["middle"]
        out["bb_lower"] = bb_res["lower"]
        out["bb_width"] = bb_res["bandwidth"]
        out["hist_volatility_20"] = cls.calculate_historical_volatility(close, 20)

        # Structural levels (strictly without look-ahead)
        levels = cls.calculate_structural_levels(high, low)
        for k, v in levels.items():
            out[k] = v

        return out

