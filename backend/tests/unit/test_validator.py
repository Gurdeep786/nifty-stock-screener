import pytest
import pandas as pd
import numpy as np
from app.providers.validator import OHLCVValidator


def test_validator_clean_record():
    is_valid, q_status, turnover = OHLCVValidator.validate_record(
        open_p=100.0, high_p=105.0, low_p=98.0, close_p=103.0, volume=50000
    )
    assert is_valid is True
    assert q_status == "CLEAN"
    assert turnover == 103.0 * 50000


def test_validator_geometric_inconsistency_fails():
    # High is lower than Low
    is_valid, q_status, _ = OHLCVValidator.validate_record(
        open_p=100.0, high_p=95.0, low_p=98.0, close_p=96.0, volume=50000
    )
    assert is_valid is False
    assert q_status == "OHLC_INVALID"

    # High is lower than Close
    is_valid, q_status, _ = OHLCVValidator.validate_record(
        open_p=100.0, high_p=102.0, low_p=98.0, close_p=105.0, volume=50000
    )
    assert is_valid is False
    assert q_status == "OHLC_INVALID"


def test_validator_zero_volume_is_flagged():
    is_valid, q_status, turnover = OHLCVValidator.validate_record(
        open_p=100.0, high_p=102.0, low_p=99.0, close_p=101.0, volume=0
    )
    assert is_valid is True
    assert q_status == "ZERO_VOLUME"
    assert turnover == 0.0


def test_validator_outlier_spike():
    # High > 10x Low
    is_valid, q_status, _ = OHLCVValidator.validate_record(
        open_p=100.0, high_p=1200.0, low_p=95.0, close_p=110.0, volume=50000
    )
    assert is_valid is True
    assert q_status == "OUTLIER_SPIKE"


def test_validate_dataframe_filters_corrupt_records():
    raw_df = pd.DataFrame([
        {"Date": "2024-01-01", "Open": 100.0, "High": 105.0, "Low": 98.0, "Close": 102.0, "Volume": 1000},
        {"Date": "2024-01-02", "Open": 102.0, "High": 90.0, "Low": 95.0, "Close": 92.0, "Volume": 1000},  # Invalid OHLC
        {"Date": "2024-01-03", "Open": 92.0, "High": 95.0, "Low": 90.0, "Close": 94.0, "Volume": 0},      # Zero Volume
        {"Date": "2024-01-04", "Open": np.nan, "High": 95.0, "Low": 90.0, "Close": 94.0, "Volume": 1000}, # Missing price
    ])

    clean_df, metrics = OHLCVValidator.validate_dataframe(raw_df, "TEST_SYM")

    assert metrics["total_rows"] == 4
    assert metrics["valid_rows"] == 2  # Rows 0 and 2 are kept
    assert metrics["invalid_rows"] == 2
    assert metrics["zero_volume_rows"] == 1
    assert metrics["clean_rows"] == 1
    assert len(clean_df) == 2

