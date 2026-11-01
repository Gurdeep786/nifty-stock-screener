import pytest
from app.repositories.stock_repo import StockRepository
from app.models.stock import Stock, StockUniverseHistory


def test_sync_universe_initial_addition(db_session, sample_constituents):
    repo = StockRepository(db_session)
    stats = repo.sync_universe(sample_constituents, index_name="NIFTY 500")

    assert stats["added"] == 3
    assert stats["removed"] == 0

    stocks = repo.list_stocks(is_active=True)
    assert len(stocks) == 3
    symbols = [s.symbol for s in stocks]
    assert "RELIANCE" in symbols
    assert "TCS" in symbols
    assert "INFY" in symbols

    # Check history entries
    history_records = db_session.query(StockUniverseHistory).all()
    assert len(history_records) == 3
    assert all(h.action == "ADDED" for h in history_records)


def test_sync_universe_detects_removals(db_session, sample_constituents):
    repo = StockRepository(db_session)
    repo.sync_universe(sample_constituents, index_name="NIFTY 500")

    # In next rebalance, INFY is removed and only RELIANCE & TCS remain
    new_constituents = [c for c in sample_constituents if c["symbol"] != "INFY"]
    stats = repo.sync_universe(new_constituents, index_name="NIFTY 500")

    assert stats["removed"] == 1
    active_stocks = repo.list_stocks(is_active=True)
    assert len(active_stocks) == 2

    infy = repo.get_stock("INFY")
    assert infy.is_active is False
    assert infy.status == "REMOVED"

