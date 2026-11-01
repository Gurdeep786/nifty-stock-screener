import pytest
import pandas as pd
from datetime import date
from app.repositories.stock_repo import StockRepository
from app.repositories.price_repo import PriceRepository
from app.models.price import StockPrice


def test_price_repo_idempotent_saving(db_session, synthetic_ohlcv_data):
    stock_repo = StockRepository(db_session)
    stock_repo.sync_universe([{"symbol": "RELIANCE", "company_name": "Reliance", "exchange": "NSE"}])

    price_repo = PriceRepository(db_session)
    df = pd.DataFrame(synthetic_ohlcv_data)

    # First save: all 30 records inserted
    inserted_1 = price_repo.save_prices("RELIANCE", df)
    assert inserted_1 == 30

    # Second save with exact same data: 0 new records inserted (deduplicated)
    inserted_2 = price_repo.save_prices("RELIANCE", df)
    assert inserted_2 == 0

    # Verify query
    hist = price_repo.get_price_history("RELIANCE")
    assert len(hist) == 30
    assert list(hist.columns) == ["Date", "Open", "High", "Low", "Close", "Adj Close", "Volume", "Traded_Value", "Quality_Status"]
    # Check ascending order
    assert hist["Date"].iloc[0] < hist["Date"].iloc[-1]

