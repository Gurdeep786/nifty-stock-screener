import pytest
import pandas as pd
from datetime import date, timedelta
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.services.calculation_service import CalculationService
from app.services.discovery_service import DiscoveryService
from app.models.screening import ScreeningResult


def test_discovery_pipeline_end_to_end(db_session):
    stock_repo = StockRepository(db_session)
    # Stock 1: RELIANCE (liquid, trending)
    # Stock 2: PENNYSTOCK (low liquidity)
    # Stock 3: NEWIPO (insufficient history)
    stock_repo.sync_universe([
        {"symbol": "RELIANCE", "company_name": "Reliance Industries Ltd.", "exchange": "NSE"},
        {"symbol": "PENNYSTOCK", "company_name": "Penny Stock Ltd.", "exchange": "NSE"},
        {"symbol": "NEWIPO", "company_name": "New IPO Ltd.", "exchange": "NSE"}
    ])

    price_repo = PriceRepository(db_session)
    base_date = date(2024, 1, 1)

    # Ingest 60 days of data for RELIANCE with upward trend and healthy turnover
    rel_records = []
    p = 2000.0
    for i in range(60):
        d = base_date + timedelta(days=i)
        o = p + 2.0
        h = o + 20.0
        l = o - 10.0
        c = o + 15.0
        v = 500_000 + (i * 10000)
        rel_records.append({
            "Date": d, "Open": o, "High": h, "Low": l, "Close": c, "Adj_Close": c,
            "Volume": v, "Traded_Value": c * v, "Quality_Status": "CLEAN"
        })
        p = c
    price_repo.save_prices("RELIANCE", pd.DataFrame(rel_records))

    # Ingest 60 days of data for PENNYSTOCK with tiny turnover (₹5,000 per day)
    penny_records = []
    for i in range(60):
        d = base_date + timedelta(days=i)
        penny_records.append({
            "Date": d, "Open": 5.0, "High": 5.2, "Low": 4.8, "Close": 5.0, "Adj_Close": 5.0,
            "Volume": 1000, "Traded_Value": 5000.0, "Quality_Status": "CLEAN"
        })
    price_repo.save_prices("PENNYSTOCK", pd.DataFrame(penny_records))

    # Ingest only 10 days for NEWIPO (insufficient history)
    ipo_records = []
    for i in range(10):
        d = base_date + timedelta(days=i)
        ipo_records.append({
            "Date": d, "Open": 100.0, "High": 105.0, "Low": 98.0, "Close": 103.0, "Adj_Close": 103.0,
            "Volume": 100_000, "Traded_Value": 10_300_000.0, "Quality_Status": "CLEAN"
        })
    price_repo.save_prices("NEWIPO", pd.DataFrame(ipo_records))

    # Step 1: Run calculations
    calc_service = CalculationService(db_session)
    calc_res = calc_service.calculate_universe()
    assert calc_res["status"] == "COMPLETED"

    # Step 2: Run discovery
    discovery_service = DiscoveryService(db_session)
    scan_res = discovery_service.run_discovery_scan("SWING")

    assert scan_res["total_scanned"] == 3
    assert scan_res["total_selected"] >= 1
    assert scan_res["total_rejected"] >= 2

    # Verify RELIANCE is selected and ranked #1
    rel_res = db_session.query(ScreeningResult).filter(ScreeningResult.symbol == "RELIANCE").first()
    assert rel_res.is_selected is True
    assert rel_res.rank_position == 1
    assert rel_res.final_score > 60.0
    assert rel_res.selection_evidence is not None
    assert "positive_factors" in rel_res.selection_evidence

    # Verify PENNYSTOCK is rejected with explicit low liquidity reason
    penny_res = db_session.query(ScreeningResult).filter(ScreeningResult.symbol == "PENNYSTOCK").first()
    assert penny_res.is_selected is False
    assert "low liquidity" in penny_res.rejection_reason.lower()

    # Verify NEWIPO is rejected with insufficient history reason
    ipo_res = db_session.query(ScreeningResult).filter(ScreeningResult.symbol == "NEWIPO").first()
    assert ipo_res.is_selected is False
    assert "inadequate trading history" in ipo_res.rejection_reason.lower()

