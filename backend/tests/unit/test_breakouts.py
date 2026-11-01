import pytest
from app.engine.breakout_detector import BreakoutDetector


def test_confirmed_breakout_with_volume():
    res = BreakoutDetector.evaluate_breakout(
        high=1050.0,
        low=1010.0,
        close=1045.0,
        open_p=1015.0,
        resistance_20=1030.0,
        support_20=950.0,
        resistance_50=1040.0,
        support_50=920.0,
        rvol_20=2.4,  # Volume confirmed >= 1.5
        atr_14=20.0
    )
    assert res["breakout_state"] == "CONFIRMED_BREAKOUT"
    assert res["volume_confirmed"] is True
    assert res["breakout_score"] >= 90.0


def test_breakout_candidate_unconfirmed_volume():
    res = BreakoutDetector.evaluate_breakout(
        high=1050.0,
        low=1010.0,
        close=1035.0,
        open_p=1015.0,
        resistance_20=1030.0,
        support_20=950.0,
        resistance_50=1060.0,
        support_50=920.0,
        rvol_20=0.8,  # RVOL < 1.5
        atr_14=20.0
    )
    assert res["breakout_state"] == "BREAKOUT_CANDIDATE"
    assert res["volume_confirmed"] is False


def test_failed_breakout_upper_rejection():
    res = BreakoutDetector.evaluate_breakout(
        high=1060.0,  # Poked above 1030
        low=1000.0,
        close=1020.0,  # Retreated back below 1030
        open_p=1010.0,
        resistance_20=1030.0,
        support_20=950.0,
        resistance_50=1080.0,
        support_50=920.0,
        rvol_20=1.8,
        atr_14=20.0
    )
    assert res["breakout_state"] == "FAILED_BREAKOUT"
    assert res["breakout_score"] <= 40.0


def test_approaching_resistance():
    res = BreakoutDetector.evaluate_breakout(
        high=1028.0,
        low=1005.0,
        close=1025.0,  # Within 1.5% below 1030
        open_p=1010.0,
        resistance_20=1030.0,
        support_20=950.0,
        resistance_50=1080.0,
        support_50=920.0,
        rvol_20=1.2,
        atr_14=20.0
    )
    assert res["breakout_state"] == "APPROACHING"


def test_breakout_retest():
    res = BreakoutDetector.evaluate_breakout(
        high=1036.0,
        low=1031.0,  # Touched just above resistance 1030
        close=1033.0,
        open_p=1035.0,
        resistance_20=1030.0,
        support_20=950.0,
        resistance_50=1080.0,
        support_50=920.0,
        rvol_20=0.6,  # Dry volume
        atr_14=20.0
    )
    assert res["breakout_state"] == "BREAKOUT_RETEST"
    assert res["breakout_score"] == 80.0


